// Client-safe provider presets. Both providers speak the OpenAI-compatible chat API.

export type ProviderId = "local" | "nim";

export interface ProviderPreset {
  label: string;
  baseUrl: string;
  model: string;
  needsApiKey: boolean;
}

export const PROVIDER_PRESETS: Record<ProviderId, ProviderPreset> = {
  local: {
    label: "Local (Ollama / LM Studio)",
    baseUrl: "http://localhost:11434/v1",
    model: "llama3.2",
    needsApiKey: false,
  },
  nim: {
    label: "NVIDIA NIM",
    baseUrl: "https://integrate.api.nvidia.com/v1",
    model: "meta/llama-3.1-8b-instruct",
    needsApiKey: true,
  },
};

export function isProviderId(value: unknown): value is ProviderId {
  return typeof value === "string" && value in PROVIDER_PRESETS;
}

export interface LLMSettings {
  provider: ProviderId;
  baseUrl: string;
  model: string;
  reviewModel: string;
  apiKeySet: boolean;
}
