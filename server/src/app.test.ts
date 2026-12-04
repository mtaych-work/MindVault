import request from 'supertest';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { createApp } from './app.js';
import { parseDraftCards, resolveProvider, reviewDrafts, saveProviderSettings } from './llm.js';
import { Store } from './store.js';

describe('stashes and cards API', () => {
  let store: Store;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    store = new Store(':memory:');
    app = createApp(store);
  });

  afterEach(() => {
    store.close();
  });

  it('rejects duplicate stash names with 409', async () => {
    await request(app).post('/api/stashes').send({ name: 'Ideas' }).expect(201);
    const res = await request(app).post('/api/stashes').send({ name: 'Ideas' }).expect(409);
    expect(res.body.error).toMatch(/already exists/);
  });

  it('returns 400 for malformed JSON bodies', async () => {
    const res = await request(app)
      .post('/api/stashes')
      .set('Content-Type', 'application/json')
      .send('{bad')
      .expect(400);
    expect(res.body.error).toBeTruthy();
  });

  it('stores card tags as an array and counts cards per stash', async () => {
    const stash = (await request(app).post('/api/stashes').send({ name: 'Science' }).expect(201)).body;
    await request(app)
      .post('/api/cards')
      .send({ stashId: stash.id, title: 'Octopus', tags: ['biology', 'animals'] })
      .expect(201);

    const cards = (await request(app).get(`/api/cards?stashId=${stash.id}`).expect(200)).body;
    expect(cards[0].tags).toEqual(['biology', 'animals']);

    const stashes = (await request(app).get('/api/stashes').expect(200)).body;
    expect(stashes[0].cardCount).toBe(1);
  });

  it('deletes a stash together with its cards', async () => {
    const stash = (await request(app).post('/api/stashes').send({ name: 'Temp' })).body;
    await request(app).post('/api/cards').send({ stashId: stash.id, title: 'Note' }).expect(201);

    await request(app).delete(`/api/stashes/${stash.id}`).expect(204);
    expect(store.listCards({ limit: 10 })).toHaveLength(0);
  });

  it('never returns the stored API key, only whether one is set', async () => {
    await request(app)
      .put('/api/settings')
      .send({ provider: 'nim', baseUrl: 'https://integrate.api.nvidia.com/v1', model: 'm', apiKey: 'nvapi-secret' })
      .expect(200);

    const res = await request(app).get('/api/settings').expect(200);
    expect(res.body.settings.apiKeySet).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain('nvapi-secret');
  });

  it('saves the API key encrypted, never as plaintext', async () => {
    await request(app)
      .put('/api/settings')
      .send({ provider: 'nim', baseUrl: 'https://integrate.api.nvidia.com/v1', model: 'm', apiKey: 'nvapi-secret' })
      .expect(200);

    const raw = store.getSetting('provider') ?? '';
    expect(raw).not.toContain('nvapi-secret');
    expect(resolveProvider(store).apiKey).toBe('nvapi-secret');
  });

  it('migrates a legacy plaintext key to encrypted storage on read', () => {
    store.setSetting(
      'provider',
      JSON.stringify({ provider: 'nim', baseUrl: 'https://integrate.api.nvidia.com/v1', model: 'm', apiKey: 'nvapi-old' }),
    );

    expect(resolveProvider(store).apiKey).toBe('nvapi-old');
    expect(store.getSetting('provider')).not.toContain('nvapi-old');
  });

  it('stores a diagram visual and rejects an SVG that is not a single svg element', async () => {
    const stash = (await request(app).post('/api/stashes').send({ name: 'Visuals' }).expect(201)).body;
    const visual = { kind: 'mermaid', content: 'flowchart LR\n  A --> B', alt: 'A to B' };
    const created = await request(app).post('/api/cards').send({ stashId: stash.id, title: 'Loop', visual }).expect(201);
    expect(created.body.visual).toEqual(visual);

    const bad = { kind: 'svg', content: '<script>alert(1)</script>', alt: '' };
    await request(app).post('/api/cards').send({ stashId: stash.id, title: 'Bad', visual: bad }).expect(400);
  });
});

describe('parseDraftCards', () => {
  it('extracts JSON wrapped in prose or code fences', () => {
    const content = 'Here you go:\n```json\n{"cards":[{"title":"A","body":"b","tags":["x"]}]}\n```';
    expect(parseDraftCards(content)).toEqual([{ title: 'A', body: 'b', tags: ['x'], visual: null }]);
  });

  it('keeps valid visuals and drops invalid ones without failing the batch', () => {
    const content = JSON.stringify({
      cards: [
        { title: 'A', body: 'b', tags: [], visual: { kind: 'mermaid', content: 'flowchart LR\n A-->B', alt: 'flow' } },
        { title: 'B', body: 'c', tags: [], visual: { kind: 'image', content: 'http://insecure.example/x.png' } },
      ],
    });
    const cards = parseDraftCards(content);
    expect(cards[0].visual?.kind).toBe('mermaid');
    expect(cards[1].visual).toBeNull();
  });

  it('rejects replies that are not valid card JSON', () => {
    expect(() => parseDraftCards('no json here')).toThrow(/did not return JSON/);
    expect(() => parseDraftCards('{"cards":[{"body":"missing title"}]}')).toThrow(/expected card format/);
  });
});

describe('reviewDrafts', () => {
  let store: Store;
  let server: http.Server;
  let reply: string;
  const drafts = ['A', 'B', 'C'].map((title) => ({ title, body: title.toLowerCase(), tags: [], visual: null }));

  beforeEach(async () => {
    store = new Store(':memory:');
    server = http.createServer((_req, res) => {
      res.setHeader('content-type', 'application/json');
      res.end(
        JSON.stringify({
          id: 'r',
          object: 'chat.completion',
          created: 0,
          model: 'reviewer',
          choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content: reply } }],
        }),
      );
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    saveProviderSettings(store, {
      provider: 'local',
      baseUrl: `http://127.0.0.1:${port}/v1`,
      model: 'drafter',
      reviewModel: 'reviewer',
    });
  });

  afterEach(async () => {
    await new Promise((resolve) => server.close(resolve));
    store.close();
  });

  it('approves passing cards and holds back flagged ones and any card without a verdict', async () => {
    reply = JSON.stringify({
      reviews: [
        { index: 0, verdict: 'pass', reason: '' },
        { index: 1, verdict: 'flag', reason: 'invented statistic' },
      ],
    });
    const outcome = await reviewDrafts(store, drafts, { sourceText: null, topic: 'Test' });
    expect(outcome.approved.map((d) => d.title)).toEqual(['A']);
    expect(outcome.flagged.map((f) => f.title)).toEqual(['B', 'C']);
    expect(outcome.flagged[0].reason).toBe('invented statistic');
    expect(outcome.flagged[1].reason).toMatch(/no verdict/);
  });

  it('throws when the reviewer reply is not JSON, so nothing gets saved', async () => {
    reply = 'Looks good to me.';
    await expect(reviewDrafts(store, drafts, { sourceText: null, topic: 'Test' })).rejects.toThrow(/did not return JSON/);
  });
});
