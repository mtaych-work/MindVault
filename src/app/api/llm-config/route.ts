import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import { getLLMSettings, saveLLMSettings } from "@/lib/llm";
import { PROVIDER_PRESETS, isProviderId } from "@/lib/llm-providers";

export async function GET() {
  const session = await getServerSession(authOptions);

  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json({ settings: await getLLMSettings(), presets: PROVIDER_PRESETS });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);

  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { provider, baseUrl, model, reviewModel, apiKey } = await req.json();

    if (!isProviderId(provider)) {
      return NextResponse.json({ error: "Choose a provider" }, { status: 400 });
    }
    if (typeof baseUrl !== "string" || !URL.canParse(baseUrl.trim())) {
      return NextResponse.json({ error: "Base URL must be a valid URL" }, { status: 400 });
    }
    if (typeof model !== "string" || !model.trim()) {
      return NextResponse.json({ error: "Model is required" }, { status: 400 });
    }

    const settings = await saveLLMSettings({
      provider,
      baseUrl,
      model,
      reviewModel: typeof reviewModel === "string" ? reviewModel : undefined,
      apiKey: typeof apiKey === "string" ? apiKey : undefined,
    });

    return NextResponse.json({ settings });
  } catch (error) {
    console.error("LLM config error:", error);
    return NextResponse.json({ error: "Failed to save LLM configuration" }, { status: 500 });
  }
}
