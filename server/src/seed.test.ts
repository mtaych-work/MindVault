import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { seed } from './seed.js';
import { Store } from './store.js';

const visualA = { kind: 'mermaid' as const, content: 'flowchart LR\n  A --> B', alt: 'A to B' };
const visualB = { kind: 'mermaid' as const, content: 'flowchart LR\n  C --> D', alt: 'C to D' };

describe('seed', () => {
  let store: Store;

  beforeEach(() => {
    store = new Store(':memory:');
  });

  afterEach(() => {
    store.close();
  });

  it('backfills a visual onto an existing card but never overwrites one', () => {
    const stashes = [{ name: 'Test', description: 'd', cards: [{ title: 'Card', body: 'b', tags: [] }] }];
    seed(store, stashes);
    const card = store.listCards({ limit: 10 })[0];
    expect(card.visual).toBeNull();

    const withVisual = [{ ...stashes[0], cards: [{ ...stashes[0].cards[0], visual: visualA }] }];
    expect(seed(store, withVisual).visualsAdded).toBe(1);
    expect(store.getCard(card.id)?.visual).toEqual(visualA);

    const withOther = [{ ...stashes[0], cards: [{ ...stashes[0].cards[0], visual: visualB }] }];
    expect(seed(store, withOther).visualsAdded).toBe(0);
    expect(store.getCard(card.id)?.visual).toEqual(visualA);
  });
});
