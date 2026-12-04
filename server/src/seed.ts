import fs from 'node:fs';
import path from 'node:path';
import type { CardVisual } from '../../shared/types.js';
import { Store } from './store.js';

interface SeedCard {
  title: string;
  body: string;
  tags: string[];
  sourceUrl?: string;
  visual?: CardVisual;
}

interface SeedStash {
  name: string;
  description: string;
  cards: SeedCard[];
}

const CONTENT_DIR = path.resolve(import.meta.dirname, '..', 'content');

export function loadSeedStashes(dir: string = CONTENT_DIR): SeedStash[] {
  return fs
    .readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .flatMap((file) => JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) as SeedStash[]);
}

export function seed(
  store: Store,
  stashes: SeedStash[] = loadSeedStashes(),
): { stashesAdded: number; cardsAdded: number; visualsAdded: number } {
  let stashesAdded = 0;
  let cardsAdded = 0;
  let visualsAdded = 0;

  for (const entry of stashes) {
    let stash = store.listStashes().find((s) => s.name === entry.name);
    if (!stash) {
      stash = store.createStash(entry.name, entry.description);
      stashesAdded += 1;
    }

    const existing = new Map(store.listCards({ stashId: stash.id, limit: 200 }).map((c) => [c.title, c]));
    for (const card of entry.cards) {
      const current = existing.get(card.title);
      if (current) {
        if (card.visual && store.setVisualIfMissing(current.id, card.visual)) visualsAdded += 1;
        continue;
      }
      store.createCard({
        stashId: stash.id,
        title: card.title,
        body: card.body,
        sourceUrl: card.sourceUrl ?? null,
        tags: card.tags,
        visual: card.visual ?? null,
      });
      cardsAdded += 1;
    }
  }

  return { stashesAdded, cardsAdded, visualsAdded };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename);
if (isMain) {
  const dbFile = process.env.DEEPSTASH_DB ?? path.resolve('data', 'deepstash.db');
  const store = new Store(dbFile);
  try {
    const result = seed(store);
    console.log(
      `Seed complete: ${result.stashesAdded} stash(es), ${result.cardsAdded} card(s) added, ${result.visualsAdded} visual(s) backfilled (db: ${dbFile}).`,
    );
  } finally {
    store.close();
  }
}
