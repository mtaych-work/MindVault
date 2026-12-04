import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { encrypt } from "@/lib/encryption";

export async function GET() {
  const session = await getServerSession(authOptions);

  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const config = await prisma.lLMConfig.findFirst();

  if (!config) {
    return NextResponse.json({ config: null });
  }

  return NextResponse.json({
    config: {
      id: config.id,
      provider: config.provider,
      endpoint: config.endpoint,
      model: config.model,
      hasApiKey: !!config.apiKeyEncrypted,
      updatedAt: config.updatedAt,
    },
  });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);

  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { provider, endpoint, model, apiKey } = await req.json();

    if (!provider || !model) {
      return NextResponse.json(
        { error: "Provider and model are required" },
        { status: 400 }
      );
    }

    const keyData = apiKey ? encrypt(apiKey) : null;

    const existing = await prisma.lLMConfig.findFirst();

    const config = existing
      ? await prisma.lLMConfig.update({
          where: { id: existing.id },
          data: {
            provider,
            endpoint: endpoint || null,
            model,
            ...(keyData ? { apiKeyEncrypted: keyData.encrypted, apiKeyIv: keyData.iv } : {}),
            updatedAt: new Date(),
          },
        })
      : await prisma.lLMConfig.create({
          data: {
            provider,
            endpoint: endpoint || null,
            model,
            apiKeyEncrypted: keyData?.encrypted ?? "",
            apiKeyIv: keyData?.iv ?? "",
          },
        });

    return NextResponse.json({
      config: {
        id: config.id,
        provider: config.provider,
        endpoint: config.endpoint,
        model: config.model,
        hasApiKey: !!config.apiKeyEncrypted,
        updatedAt: config.updatedAt,
      },
    });
  } catch (error) {
    console.error("LLM config error:", error);
    return NextResponse.json(
      { error: "Failed to save LLM configuration" },
      { status: 500 }
    );
  }
}