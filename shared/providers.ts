import type { ProviderId } from './types.js';

export interface ProviderPreset {
  label: string;
  baseUrl: string;
  model: string;
  needsApiKey: boolean;
}

// Both presets speak the OpenAI-compatible chat API, so one client handles either.
export const PROVIDER_PRESETS: Record<ProviderId, ProviderPreset> = {
  local: {
    label: 'Local (Ollama / LM Studio)',
    baseUrl: 'http://localhost:11434/v1',
    model: 'llama3.2',
    needsApiKey: false,
  },
  nim: {
    label: 'NVIDIA NIM',
    baseUrl: 'https://integrate.api.nvidia.com/v1',
    model: 'meta/llama-3.1-8b-instruct',
    needsApiKey: true,
  },
};
