import fs from 'node:fs';
import path from 'node:path';

import type { CardVisual } from '../../shared/types.js';

export interface ExportCard {
  title: string;
  body: string;
  tags: string[];
  sourceUrl?: string;
  visual?: CardVisual;
}

export interface ExportStash {
  name: string;
  description: string;
  cards: ExportCard[];
}

export const GENERATED_CONTENT_FILE = path.resolve(import.meta.dirname, '..', 'content', 'generated.json');

/** Merges a stash's cards into a content file, keeping existing stashes and skipping duplicate titles. */
export function appendToContentFile(file: string, stash: ExportStash): void {
  const stashes: ExportStash[] = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
  let entry = stashes.find((s) => s.name === stash.name);
  if (!entry) {
    entry = { name: stash.name, description: stash.description, cards: [] };
    stashes.push(entry);
  }
  const titles = new Set(entry.cards.map((c) => c.title));
  for (const card of stash.cards) {
    if (titles.has(card.title)) continue;
    entry.cards.push(card);
    titles.add(card.title);
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(stashes, null, 2)}\n`);
}
