import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { decrypt } from "@/lib/encryption";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { prompt, lessonId } = await req.json();

    if (!prompt) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }

    const config = await prisma.lLMConfig.findFirst({
      where: { isActive: true },
    });

    if (!config) {
      return NextResponse.json(
        { error: "No active LLM configuration found. Please ask an admin to set one up." },
        { status: 400 }
      );
    }

    let apiKey = "";
    if (config.apiKeyEncrypted) {
      try {
        apiKey = decrypt(config.apiKeyEncrypted, config.apiKeyIv);
      } catch {
        return NextResponse.json(
          { error: "Failed to decrypt LLM API key" },
          { status: 500 }
        );
      }
    }

    const systemPrompt = `You are a microlearning content generator for an app called MindVault. Generate concise, engaging, easy-to-understand learning content in JSON format with fields: title, description, estimatedMinutes, and contents (array of { type: "text" | "illustration", content: string, order: number }). Keep lessons short (2-5 minutes read), use vibrant language, and make concepts intuitive. User prompt: ${prompt}`;

    let responseText = "";

    if (config.provider === "local") {
      // Local LLM (e.g., Ollama) - OpenAI-compatible chat endpoint
      const endpoint = config.endpoint || "http://localhost:11434/v1/chat/completions";
      const llmRes = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
        },
        body: JSON.stringify({
          model: config.model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: prompt },
          ],
          temperature: 0.7,
          max_tokens: 1500,
        }),
      });

      if (!llmRes.ok) {
        throw new Error(`Local LLM error: ${llmRes.statusText}`);
      }

      const data = await llmRes.json();
      responseText = data.choices?.[0]?.message?.content || "";
    } else {
      // Cloud LLM (OpenAI-compatible)
      const endpoint = config.endpoint || "https://api.openai.com/v1/chat/completions";
      const llmRes = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: config.model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: prompt },
          ],
          temperature: 0.7,
          max_tokens: 1500,
        }),
      });

      if (!llmRes.ok) {
        throw new Error(`Cloud LLM error: ${llmRes.statusText}`);
      }

      const data = await llmRes.json();
      responseText = data.choices?.[0]?.message?.content || "";
    }

    // Try to parse JSON from the LLM response
    type ParsedLesson = {
      title?: string;
      description?: string;
      estimatedMinutes?: number;
      contents?: { type?: string; content?: string; order?: number }[];
    };
    let parsed: ParsedLesson | null = null;
    try {
      const jsonStart = responseText.indexOf("{");
      const jsonEnd = responseText.lastIndexOf("}");
      if (jsonStart !== -1 && jsonEnd !== -1) {
        parsed = JSON.parse(responseText.slice(jsonStart, jsonEnd + 1));
      }
    } catch {
      parsed = null;
    }

    if (!parsed) {
      // Fallback: wrap raw text as a single text content block
      parsed = {
        title: "Generated Lesson",
        description: "AI-generated microlearning content",
        estimatedMinutes: 3,
        contents: [{ type: "text", content: responseText, order: 1 }],
      };
    }

    // Optionally save as a new lesson
    let lesson = null;
    if (lessonId) {
      lesson = await prisma.lesson.update({
        where: { id: lessonId },
        data: {
          title: parsed.title || "Generated Lesson",
          description: parsed.description || null,
          estimatedMinutes: parsed.estimatedMinutes || 3,
          contents: {
            deleteMany: {},
            create: (parsed.contents || []).map((c, i) => ({
              type: c.type || "text",
              content: c.content || "",
              order: i + 1,
            })),
          },
        },
        include: { contents: true },
      });
    }

    return NextResponse.json({
      content: parsed,
      lesson,
    });
  } catch (error) {
    console.error("Generate error:", error);
    return NextResponse.json(
      { error: "Failed to generate content" },
      { status: 500 }
    );
  }
}