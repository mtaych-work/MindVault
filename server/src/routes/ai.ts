import { Router } from 'express';
import { z } from 'zod';
import type { GenerateCardsResult, TopicCardsResult } from '../../../shared/types.js';
import { appendToContentFile } from '../export.js';
import { fetchReadableText } from '../extract.js';
import { HttpError } from '../http.js';
import { type DraftCard, type FlaggedDraft, generateDraftCards, generateTopicCards, reviewDrafts } from '../llm.js';
import type { Store } from '../store.js';

const generateSchema = z.object({
  url: z.url(),
  stashId: z.number().int().positive(),
});

const topicSchema = z.object({
  topic: z.string().trim().min(2).max(200),
  stashName: z.string().trim().min(1).max(80),
  count: z.number().int().min(1).max(10).default(5),
});

/** Runs the reviewer. Any failure becomes a 502 so unreviewed drafts are never saved. */
async function reviewOrFail(
  store: Store,
  drafts: DraftCard[],
  context: { sourceText: string | null; topic: string | null },
): Promise<{ approved: DraftCard[]; flagged: FlaggedDraft[] }> {
  try {
    return await reviewDrafts(store, drafts, context);
  } catch (err) {
    throw new HttpError(502, `Review failed, nothing was saved: ${err instanceof Error ? err.message : 'unknown error'}`);
  }
}

export function aiRoutes(store: Store, exportFile: string | null): Router {
  const router = Router();

  router.post('/topic-cards', async (req, res) => {
    const parsed = topicSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0].message);
    const { topic, stashName, count } = parsed.data;

    let drafts: DraftCard[];
    try {
      drafts = (await generateTopicCards(store, topic, count)).slice(0, count);
    } catch (err) {
      throw new HttpError(502, err instanceof Error ? err.message : 'The model request failed');
    }
    const review = await reviewOrFail(store, drafts, { sourceText: null, topic });

    // Only create the stash once the model has answered, so a failed request leaves nothing behind.
    const existing = store.listStashes().find((s) => s.name.toLowerCase() === stashName.toLowerCase());
    const stash = existing ?? store.createStash(stashName, `Generated from: ${topic}`);
    const titles = new Set(store.listCards({ stashId: stash.id, limit: 200 }).map((c) => c.title.toLowerCase()));

    const fresh = review.approved.filter((draft) => !titles.has(draft.title.toLowerCase()));
    const cards = fresh.map((draft) =>
      store.createCard({
        stashId: stash.id,
        title: draft.title,
        body: draft.body,
        sourceUrl: null,
        tags: draft.tags,
        visual: draft.visual,
      }),
    );

    if (exportFile && cards.length > 0) {
      appendToContentFile(exportFile, {
        name: stash.name,
        description: stash.description,
        cards: fresh.map(({ title, body, tags, visual }) => ({ title, body, tags, ...(visual && { visual }) })),
      });
    }

    const result: TopicCardsResult = {
      stash: store.getStash(stash.id)!,
      cards,
      skipped: review.approved.length - fresh.length,
      flagged: review.flagged,
    };
    res.status(201).json(result);
  });

  router.post('/generate-cards', async (req, res) => {
    const parsed = generateSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0].message);
    const { url, stashId } = parsed.data;
    if (!store.getStash(stashId)) throw new HttpError(404, 'Stash not found');

    let page: { title: string; text: string };
    try {
      page = await fetchReadableText(url);
    } catch (err) {
      throw new HttpError(422, err instanceof Error ? err.message : 'Could not read the page');
    }

    let drafts: DraftCard[];
    try {
      drafts = await generateDraftCards(store, page.title, page.text);
    } catch (err) {
      throw new HttpError(502, err instanceof Error ? err.message : 'The model request failed');
    }
    const review = await reviewOrFail(store, drafts, { sourceText: page.text, topic: null });

    const cards = review.approved.map((draft) =>
      store.createCard({
        stashId,
        title: draft.title,
        body: draft.body,
        sourceUrl: url,
        tags: draft.tags,
        visual: draft.visual,
      }),
    );
    const result: GenerateCardsResult = { cards, sourceTitle: page.title, flagged: review.flagged };
    res.status(201).json(result);
  });

  return router;
}
