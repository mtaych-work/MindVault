import type {
  Card,
  GenerateCardsResult,
  ProviderId,
  ProviderSettings,
  ProviderSettingsInput,
  Stash,
  TopicCardsResult,
} from '../../shared/types';
import type { ProviderPreset } from '../../shared/providers';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json' },
  });
  if (response.status === 204) return undefined as T;
  const data = (await response.json()) as { error?: string } & T;
  if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status})`);
  return data;
}

const json = (body: unknown) => JSON.stringify(body);

export const api = {
  stashes: () => request<Stash[]>('/stashes'),
  createStash: (name: string, description: string) =>
    request<Stash>('/stashes', { method: 'POST', body: json({ name, description }) }),
  deleteStash: (id: number) => request<void>(`/stashes/${id}`, { method: 'DELETE' }),

  cards: (stashId?: number) =>
    request<Card[]>(`/cards?limit=100${stashId ? `&stashId=${stashId}` : ''}`),
  createCard: (input: { stashId: number; title: string; body: string; tags: string[] }) =>
    request<Card>('/cards', { method: 'POST', body: json(input) }),
  deleteCard: (id: number) => request<void>(`/cards/${id}`, { method: 'DELETE' }),

  settings: () =>
    request<{ settings: ProviderSettings; presets: Record<ProviderId, ProviderPreset> }>('/settings'),
  saveSettings: (input: ProviderSettingsInput) =>
    request<ProviderSettings>('/settings', { method: 'PUT', body: json(input) }),
  testSettings: (draft?: { baseUrl?: string; apiKey?: string }) =>
    request<{ ok: boolean; models?: string[]; error?: string }>('/settings/test', {
      method: 'POST',
      body: json(draft ?? {}),
    }),

  generateCards: (url: string, stashId: number) =>
    request<GenerateCardsResult>('/ai/generate-cards', { method: 'POST', body: json({ url, stashId }) }),
  topicCards: (input: { topic: string; stashName: string; count: number }) =>
    request<TopicCardsResult>('/ai/topic-cards', { method: 'POST', body: json(input) }),
};

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong';
}
