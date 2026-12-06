import prisma from "@/lib/prisma";
import { decrypt, encrypt } from "@/lib/encryption";
import { PROVIDER_PRESETS, isProviderId, type LLMSettings, type ProviderId } from "@/lib/llm-providers";

const MODEL_LIST_TIMEOUT_MS = 30_000;
// Streaming replies keep the connection alive, so this limits silence between chunks rather than total generation time.
const LLM_IDLE_TIMEOUT_MS = 300_000;

export interface LLMConfig {
  provider: ProviderId;
  baseUrl: string;
  model: string;
  reviewModel: string;
  apiKey: string;
}

export interface LLMSettingsInput {
  provider: ProviderId;
  baseUrl: string;
  model: string;
  reviewModel?: string;
  /** Omit or leave empty to keep the stored key. */
  apiKey?: string;
}

// Accepts a base URL, and also strips a full /chat/completions URL saved by an earlier version.
function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, "").replace(/\/chat\/completions$/, "");
}

/** Stored key wins; otherwise NVIDIA NIM falls back to the NVIDIA_API_KEY environment variable. */
export async function resolveLLMConfig(): Promise<LLMConfig> {
  const row = await prisma.lLMConfig.findFirst({ where: { isActive: true } });
  const provider: ProviderId = row && isProviderId(row.provider) ? row.provider : "local";
  const preset = PROVIDER_PRESETS[provider];

  let apiKey = "";
  if (row?.apiKeyEncrypted) {
    try {
      apiKey = decrypt(row.apiKeyEncrypted, row.apiKeyIv);
    } catch {
      throw new Error("The saved API key could not be decrypted. Re-enter it on the LLM Configuration page.");
    }
  }
  if (!apiKey && provider === "nim") {
    apiKey = process.env.NVIDIA_API_KEY ?? "";
  }

  return {
    provider,
    baseUrl: normalizeBaseUrl(row?.endpoint || preset.baseUrl),
    model: row?.model || preset.model,
    reviewModel: row?.reviewModel ?? "",
    apiKey,
  };
}

export async function getLLMSettings(): Promise<LLMSettings> {
  const config = await resolveLLMConfig();
  return {
    provider: config.provider,
    baseUrl: config.baseUrl,
    model: config.model,
    reviewModel: config.reviewModel,
    apiKeySet: config.apiKey.length > 0,
  };
}

export async function saveLLMSettings(input: LLMSettingsInput): Promise<LLMSettings> {
  const existing = await prisma.lLMConfig.findFirst({ where: { isActive: true } });
  const keyData = input.apiKey?.trim() ? encrypt(input.apiKey.trim()) : null;
  const data = {
    provider: input.provider,
    endpoint: normalizeBaseUrl(input.baseUrl),
    model: input.model.trim(),
    reviewModel: input.reviewModel?.trim() ?? existing?.reviewModel ?? "",
  };

  if (existing) {
    await prisma.lLMConfig.update({
      where: { id: existing.id },
      data: {
        ...data,
        ...(keyData ? { apiKeyEncrypted: keyData.encrypted, apiKeyIv: keyData.iv } : {}),
      },
    });
  } else {
    await prisma.lLMConfig.create({
      data: {
        ...data,
        apiKeyEncrypted: keyData?.encrypted ?? "",
        apiKeyIv: keyData?.iv ?? "",
      },
    });
  }
  return getLLMSettings();
}

/** Lists model ids from the provider. Draft URL/key from the form override the saved values when given. */
export async function listLLMModels(draft: { baseUrl?: string; apiKey?: string } = {}): Promise<string[]> {
  const saved = await resolveLLMConfig();
  const baseUrl = normalizeBaseUrl(draft.baseUrl || saved.baseUrl);
  const apiKey = draft.apiKey?.trim() || saved.apiKey;

  const res = await fetch(`${baseUrl}/models`, {
    headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
    signal: AbortSignal.timeout(MODEL_LIST_TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`Provider returned ${res.status} ${res.statusText}`);
  }
  const data = await res.json();
  const ids: string[] = (data.data ?? []).map((m: { id?: unknown }) => String(m.id ?? "")).filter(Boolean);
  return ids.sort((a, b) => a.localeCompare(b));
}

/** Sends a system and user prompt through a named model on the active provider. */
async function callModel(
  model: string,
  systemPrompt: string,
  userPrompt: string,
  maxTokens = 4000
): Promise<string> {
  const config = await resolveLLMConfig();
  if (config.provider === "nim" && !config.apiKey) {
    throw new Error(`LLM model "${model}" (${config.provider}) could not run: no NVIDIA API key is set. Add one on the LLM Configuration page or set NVIDIA_API_KEY.`);
  }

  const controller = new AbortController();
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  const resetIdleTimer = () => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(
      () => controller.abort(new Error(`no response data for ${LLM_IDLE_TIMEOUT_MS / 1000} seconds`)),
      LLM_IDLE_TIMEOUT_MS,
    );
  };

  try {
    resetIdleTimer();
    const res = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.7,
        max_tokens: maxTokens,
        stream: true,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`provider returned ${res.status} ${res.statusText}`);
    }
    if (!res.body) {
      throw new Error("provider returned no response body");
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let content = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      resetIdleTimer();
      buffer += decoder.decode(value, { stream: true });
      let newline = buffer.indexOf("\n");
      while (newline !== -1) {
        const line = buffer.slice(0, newline).trim();
        buffer = buffer.slice(newline + 1);
        newline = buffer.indexOf("\n");
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        const delta = JSON.parse(payload).choices?.[0]?.delta?.content;
        if (typeof delta === "string") content += delta;
      }
    }

    if (!content.trim()) {
      throw new Error("provider returned an empty response");
    }
    return content;
  } catch (error) {
    const detail = error instanceof Error ? error.message : "unknown request error";
    if (/\b503\b/.test(detail)) {
      throw new Error(
        `LLM model "${model}" (${config.provider}) is temporarily unavailable (HTTP 503). Open Admin → LLM Configuration and click Test connection. If this model fails, select another available model; if it passes, wait a few minutes and retry course generation.`,
      );
    }
    throw new Error(`LLM model "${model}" (${config.provider}) failed: ${detail}`);
  } finally {
    clearTimeout(idleTimer);
  }
}

/** Sends a generation request using the configured course-generation model. */
export async function callActiveLLM(systemPrompt: string, userPrompt: string, maxTokens = 4000): Promise<string> {
  const config = await resolveLLMConfig();
  return callModel(config.model, systemPrompt, userPrompt, maxTokens);
}

/** Sends an independent review request using the configured review model (or generation model fallback). */
export async function callReviewLLM(systemPrompt: string, userPrompt: string, maxTokens = 4000): Promise<string> {
  const config = await resolveLLMConfig();
  return callModel(config.reviewModel || config.model, systemPrompt, userPrompt, maxTokens);
}
