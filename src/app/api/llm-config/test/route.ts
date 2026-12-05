import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import { listLLMModels, resolveLLMConfig } from "@/lib/llm";

export const maxDuration = 120;

type ModelCheck = {
  purpose: "generation" | "review";
  model: string;
  ok: boolean;
  message: string;
};

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, "").replace(/\/chat\/completions$/, "");
}

async function probeModel(baseUrl: string, apiKey: string, model: string, timeoutMs = 30_000): Promise<{ ok: boolean; message: string }> {
  try {
    const response = await fetch(`${normalizeBaseUrl(baseUrl)}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: "Connection test. Reply with one short word." },
          { role: "user", content: "Ready?" },
        ],
        max_tokens: 4,
        temperature: 0,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!response.ok) {
      if (response.status === 503) {
        return { ok: false, message: "Provider temporarily unavailable (HTTP 503). Retry shortly, or select another model if this keeps happening." };
      }
      const detail = (await response.text()).slice(0, 240);
      return { ok: false, message: `Provider returned ${response.status}${detail ? `: ${detail}` : ""}` };
    }
    const result = await response.json().catch(() => null);
    if (!Array.isArray(result?.choices) || result.choices.length === 0) {
      return { ok: false, message: "Provider responded, but returned no completion." };
    }
    return { ok: true, message: "Ready to use." };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "The model test failed.",
    };
  }
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const baseUrl = typeof body.baseUrl === "string" ? body.baseUrl : "";
  const provider = typeof body.provider === "string" ? body.provider : "";
  const model = typeof body.model === "string" ? body.model.trim() : "";
  const reviewModel = typeof body.reviewModel === "string" ? body.reviewModel.trim() : "";
  const draftKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";

  try {
    const saved = await resolveLLMConfig();
    const apiKey = draftKey || (provider === "nim"
      ? process.env.NVIDIA_API_KEY || saved.apiKey
      : saved.provider === provider ? saved.apiKey : "");
    const models = await listLLMModels({ baseUrl, apiKey });
    if (body.listOnly === true) return NextResponse.json({ ok: true, models, checks: [] });

    if (body.scanModels === true) {
      if (!models.length) {
        return NextResponse.json({ ok: false, models, attempts: [], error: "The provider did not return any models to check. Verify the API key and provider URL." });
      }
      const candidates = Array.from(new Set([model, ...models].filter((candidate): candidate is string => Boolean(candidate && models.includes(candidate))))).slice(0, 8);
      const attempts: Array<{ model: string; ok: boolean; message: string }> = [];
      for (const candidate of candidates) {
        const check = await probeModel(baseUrl, apiKey, candidate, 12_000);
        attempts.push({ model: candidate, ...check });
        if (check.ok) {
          return NextResponse.json({ ok: true, models, attempts, workingModel: candidate });
        }
      }
      return NextResponse.json({ ok: false, models, attempts, error: `None of the first ${attempts.length} available models completed a test request. Check the failures below, then retry or verify your NVIDIA API access.` });
    }

    if (!model) {
      return NextResponse.json({ ok: false, models, error: "Choose a generation model before testing." });
    }

    const selectedReviewModel = reviewModel || model;
    const selected = model === selectedReviewModel ? [model] : [model, selectedReviewModel];
    const results = await Promise.all(selected.map(async (selectedModel) => {
      if (!models.includes(selectedModel)) {
        return [selectedModel, { ok: false, message: "This model is not listed by the provider. Select an available model." }] as const;
      }
      return [selectedModel, await probeModel(baseUrl, apiKey, selectedModel)] as const;
    }));
    const byModel = new Map(results);
    const checks: ModelCheck[] = [
      { purpose: "generation", model, ...byModel.get(model)! },
      { purpose: "review", model: selectedReviewModel, ...byModel.get(selectedReviewModel)! },
    ];

    return NextResponse.json({
      ok: checks.every((check) => check.ok),
      models,
      checks,
      error: checks.every((check) => check.ok) ? undefined : "One or more selected models are not usable. Review the results and choose a working model.",
    });
  } catch (error) {
    return NextResponse.json({
      ok: false,
      error: error instanceof Error ? error.message : "Connection failed",
    });
  }
}
