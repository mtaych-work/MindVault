import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appendToContentFile } from './export.js';

describe('appendToContentFile', () => {
  let dir: string;
  let file: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deepstash-export-'));
    file = path.join(dir, 'generated.json');
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('merges cards into an existing stash and skips duplicate titles', () => {
    const card = { title: 'Habit loop', body: 'Cue, craving, response, reward.', tags: ['habits'] };
    appendToContentFile(file, { name: 'Book: X', description: 'd', cards: [card] });
    appendToContentFile(file, {
      name: 'Book: X',
      description: 'other',
      cards: [card, { title: 'Second idea', body: 'b', tags: [] }],
    });

    const stashes = JSON.parse(fs.readFileSync(file, 'utf8'));
    expect(stashes).toHaveLength(1);
    expect(stashes[0].description).toBe('d');
    expect(stashes[0].cards.map((c: { title: string }) => c.title)).toEqual(['Habit loop', 'Second idea']);
  });
});
