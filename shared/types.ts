// Types shared by the server and the client. Keep API shapes here so both sides stay in sync.

export interface Stash {
  id: number;
  name: string;
  description: string;
  createdAt: string;
  cardCount: number;
}

/**
 * Optional picture attached to a card.
 * - mermaid: diagram source (flowchart, sequence, mindmap, ...) rendered in the browser.
 * - svg: a small inline illustration, sanitised before rendering.
 * - image: an https URL to a picture.
 */
export interface CardVisual {
  kind: 'mermaid' | 'svg' | 'image';
  content: string;
  alt: string;
}

export interface Card {
  id: number;
  stashId: number;
  title: string;
  body: string;
  sourceUrl: string | null;
  tags: string[];
  visual: CardVisual | null;
  createdAt: string;
}

export type ProviderId = 'local' | 'nim';

export interface ProviderSettings {
  provider: ProviderId;
  baseUrl: string;
  model: string;
  /** Empty means the drafting model also reviews the drafts. */
  reviewModel: string;
  apiKeySet: boolean;
}

export interface ProviderSettingsInput {
  provider: ProviderId;
  baseUrl: string;
  model: string;
  reviewModel?: string;
  /** Omit or leave empty to keep the stored key. */
  apiKey?: string;
}

/** A drafted card the reviewer held back. It is not saved or exported. */
export interface FlaggedDraft {
  title: string;
  body: string;
  reason: string;
}

export interface GenerateCardsResult {
  cards: Card[];
  sourceTitle: string;
  flagged: FlaggedDraft[];
}

export interface TopicCardsResult {
  stash: Stash;
  cards: Card[];
  /** Drafts skipped because a card with the same title already exists in the stash. */
  skipped: number;
  flagged: FlaggedDraft[];
}
