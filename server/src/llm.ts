import OpenAI from 'openai';
import { z } from 'zod';
import { PROVIDER_PRESETS } from '../../shared/providers.js';
import type { CardVisual, ProviderId, ProviderSettings, ProviderSettingsInput } from '../../shared/types.js';
import type { Store } from './store.js';
import { decryptSecret, encryptSecret } from './secrets.js';
import { parseVisualOrNull } from './visual.js';

const SETTINGS_KEY = 'provider';

export interface ProviderConfig {
  provider: ProviderId;
  baseUrl: string;
  model: string;
  /** Model that reviews drafts. Empty means the drafting model is reused. */
  reviewModel: string;
  apiKey: string;
}

const storedSchema = z.object({
  provider: z.enum(['local', 'nim']),
  baseUrl: z.url(),
  model: z.string().min(1),
  reviewModel: z.string().optional(),
  apiKeyEnc: z.string().optional(),
  // Plaintext key from earlier versions; migrated to apiKeyEnc on read.
  apiKey: z.string().optional(),
});

const cardsResponseSchema = z.object({
  cards: z
    .array(
      z.object({
        title: z.string().min(1).max(200),
        body: z.string().max(2000).default(''),
        tags: z.array(z.string().max(40)).max(8).default([]),
        visual: z.unknown().optional(),
      }),
    )
    .max(10),
});

export interface DraftCard {
  title: string;
  body: string;
  tags: string[];
  visual: CardVisual | null;
}

const VISUAL_RULES = `Optionally add a "visual" diagram when a process, cycle, comparison or hierarchy is central to the card.
A visual is {"kind":"mermaid","content":"<mermaid source>","alt":"<short description>"}. Use a flowchart, mindmap or timeline, with at most 8 nodes and plain labels (no quotes or brackets inside labels).
If no diagram helps, set "visual" to null.`;

const SUMMARY_PROMPT = `You turn an article into short "idea cards" for a personal knowledge feed.
Create 3 to 6 cards. Each card has a short title, a body of 1 to 3 sentences in plain language, and up to 4 lowercase tags.
${VISUAL_RULES}
Respond with JSON only, in this exact shape:
{"cards":[{"title":"...","body":"...","tags":["..."],"visual":null}]}`;

const TOPIC_PROMPT = `You write short, accurate "idea cards" for a personal knowledge feed.
Use your own knowledge of the topic. If the topic is a book, cover its key ideas and put the author's name in the tags.
Write original summaries in plain language. Do not quote books or articles.
Create the number of cards requested. Each card has a short title, a body of 1 to 3 sentences, and up to 4 lowercase tags.
${VISUAL_RULES}
Respond with JSON only, in this exact shape:
{"cards":[{"title":"...","body":"...","tags":["..."],"visual":null}]}`;


const DEFAULT_CONFIG: ProviderConfig = {
  provider: 'local',
  baseUrl: PROVIDER_PRESETS.local.baseUrl,
  model: PROVIDER_PRESETS.local.model,
  reviewModel: '',
  apiKey: '',
};

function readStored(store: Store): ProviderConfig {
  const raw = store.getSetting(SETTINGS_KEY);
  if (!raw) return DEFAULT_CONFIG;
  let stored: z.infer<typeof storedSchema>;
  try {
    const parsed = storedSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return DEFAULT_CONFIG;
    stored = parsed.data;
  } catch {
    return DEFAULT_CONFIG;
  }

  if (stored.apiKey) {
    // Legacy plaintext key: re-save it encrypted.
    const config = {
      provider: stored.provider,
      baseUrl: stored.baseUrl,
      model: stored.model,
      reviewModel: stored.reviewModel ?? '',
      apiKey: stored.apiKey,
    };
    persistConfig(store, config);
    return config;
  }
  const apiKey = stored.apiKeyEnc ? (decryptSecret(stored.apiKeyEnc, store.secretKey) ?? '') : '';
  return {
    provider: stored.provider,
    baseUrl: stored.baseUrl,
    model: stored.model,
    reviewModel: stored.reviewModel ?? '',
    apiKey,
  };
}

/** Writes the config to the database with the API key encrypted. */
function persistConfig(store: Store, config: ProviderConfig): void {
  store.setSetting(
    SETTINGS_KEY,
    JSON.stringify({
      provider: config.provider,
      baseUrl: config.baseUrl,
      model: config.model,
      reviewModel: config.reviewModel,
      apiKeyEnc: config.apiKey ? encryptSecret(config.apiKey, store.secretKey) : undefined,
    }),
  );
}

/** Stored key wins; otherwise fall back to the NVIDIA_API_KEY environment variable for NIM. */
export function resolveProvider(store: Store): ProviderConfig {
  const stored = readStored(store);
  if (!stored.apiKey && stored.provider === 'nim') {
    return { ...stored, apiKey: process.env.NVIDIA_API_KEY ?? '' };
  }
  return stored;
}

export function getProviderSettings(store: Store): ProviderSettings {
  const config = resolveProvider(store);
  return {
    provider: config.provider,
    baseUrl: config.baseUrl,
    model: config.model,
    reviewModel: config.reviewModel,
    apiKeySet: config.apiKey.length > 0,
  };
}

export function saveProviderSettings(store: Store, input: ProviderSettingsInput): ProviderSettings {
  const current = readStored(store);
  const next: ProviderConfig = {
    provider: input.provider,
    baseUrl: input.baseUrl.trim(),
    model: input.model.trim(),
    reviewModel: input.reviewModel?.trim() ?? current.reviewModel,
    apiKey: input.apiKey?.trim() || current.apiKey,
  };
  persistConfig(store, next);
  return getProviderSettings(store);
}

function createClient(config: ProviderConfig): OpenAI {
  return new OpenAI({
    baseURL: config.baseUrl,
    // Local servers ignore the key, but the SDK requires a non-empty value.
    apiKey: config.apiKey || 'not-needed',
    timeout: 60_000,
    maxRetries: 1,
  });
}

/** Lists model ids from the provider. Draft URL/key from the form override the saved values when given. */
export async function testConnection(
  store: Store,
  draft: { baseUrl?: string; apiKey?: string } = {},
): Promise<string[]> {
  const saved = resolveProvider(store);
  const config: ProviderConfig = {
    ...saved,
    baseUrl: draft.baseUrl?.trim() || saved.baseUrl,
    apiKey: draft.apiKey?.trim() || saved.apiKey,
  };
  const models = await createClient(config).models.list();
  return models.data.map((m) => m.id).sort((a, b) => a.localeCompare(b));
}

/** Extracts the first JSON object from a model reply and validates it against the card schema. */
export function parseDraftCards(content: string): DraftCard[] {
  const start = content.indexOf('{');
  const end = content.lastIndexOf('}');
  if (start < 0 || end <= start) {
    throw new Error('The model did not return JSON.');
  }
  let json: unknown;
  try {
    json = JSON.parse(content.slice(start, end + 1));
  } catch {
    throw new Error('The model returned malformed JSON.');
  }
  const parsed = cardsResponseSchema.safeParse(json);
  if (!parsed.success) {
    throw new Error('The model JSON did not match the expected card format.');
  }
  return parsed.data.cards.map((card) => ({ ...card, visual: parseVisualOrNull(card.visual) }));
}

async function chatJson(store: Store, model: string, system: string, user: string, temperature: number): Promise<string> {
  const config = resolveProvider(store);
  if (config.provider === 'nim' && !config.apiKey) {
    throw new Error('No NVIDIA API key is set. Add one in Settings or set NVIDIA_API_KEY.');
  }
  const completion = await createClient(config).chat.completions.create({
    model,
    temperature,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
  });
  return completion.choices[0]?.message?.content ?? '';
}

function requestCards(store: Store, system: string, user: string): Promise<DraftCard[]> {
  const model = resolveProvider(store).model;
  return chatJson(store, model, system, user, 0.3).then(parseDraftCards);
}

export function generateDraftCards(store: Store, title: string, text: string): Promise<DraftCard[]> {
  return requestCards(store, SUMMARY_PROMPT, `Article title: ${title}\n\n${text}`);
}

export function generateTopicCards(store: Store, topic: string, count: number): Promise<DraftCard[]> {
  return requestCards(store, TOPIC_PROMPT, `Topic: ${topic}\nNumber of cards: ${count}`);
}

export interface FlaggedDraft {
  title: string;
  body: string;
  reason: string;
}

export interface ReviewOutcome {
  approved: DraftCard[];
  flagged: FlaggedDraft[];
}

const REVIEW_PROMPT = `You are a strict fact-checker for short "idea cards".
For each card, decide whether it is accurate, not misleading, and supported by the source text if one is given.
Flag a card if it states invented or unverifiable statistics, study results, quotes, dates or names, or if a claim is wrong or overstated.
Flag a card if it is vague or says nothing specific. Pass the rest.
Respond with JSON only, in this exact shape:
{"reviews":[{"index":0,"verdict":"pass","reason":""},{"index":1,"verdict":"flag","reason":"short reason"}]}`;

const reviewSchema = z.object({
  reviews: z.array(
    z.object({
      index: z.number().int().min(0),
      verdict: z.enum(['pass', 'flag']),
      reason: z.string().max(400).default(''),
    }),
  ),
});

const REVIEW_SOURCE_LIMIT = 8000;

/**
 * Runs a second model over the drafts before anything is saved. A card that is flagged, or that the
 * reviewer did not return a verdict for, is held back with its reason. A reviewer failure throws so that
 * nothing unreviewed gets published.
 */
export async function reviewDrafts(
  store: Store,
  drafts: DraftCard[],
  context: { sourceText: string | null; topic: string | null },
): Promise<ReviewOutcome> {
  if (drafts.length === 0) return { approved: [], flagged: [] };
  const config = resolveProvider(store);
  const model = config.reviewModel || config.model;

  const grounding = context.sourceText
    ? `Source text:\n${context.sourceText.slice(0, REVIEW_SOURCE_LIMIT)}`
    : `No source text. Judge the cards against well-established knowledge of this topic: ${context.topic ?? 'unknown'}.`;
  const cards = drafts.map((d, index) => ({ index, title: d.title, body: d.body }));
  const user = `${grounding}\n\nCards to review:\n${JSON.stringify(cards, null, 2)}`;

  const content = await chatJson(store, model, REVIEW_PROMPT, user, 0);
  const start = content.indexOf('{');
  const end = content.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('The reviewer did not return JSON.');
  let json: unknown;
  try {
    json = JSON.parse(content.slice(start, end + 1));
  } catch {
    throw new Error('The reviewer returned malformed JSON.');
  }
  const parsed = reviewSchema.safeParse(json);
  if (!parsed.success) throw new Error('The reviewer JSON did not match the expected format.');

  const verdicts = new Map(parsed.data.reviews.map((r) => [r.index, r]));
  const approved: DraftCard[] = [];
  const flagged: FlaggedDraft[] = [];
  drafts.forEach((draft, index) => {
    const review = verdicts.get(index);
    if (review?.verdict === 'pass') {
      approved.push(draft);
    } else {
      flagged.push({
        title: draft.title,
        body: draft.body,
        reason: review?.reason || 'The reviewer returned no verdict for this card.',
      });
    }
  });
  return { approved, flagged };
}
