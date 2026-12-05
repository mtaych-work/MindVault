import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { callActiveLLM, resolveLLMConfig } from "@/lib/llm";
import { jsonrepair } from "jsonrepair";
import { builtinIllustration, isSafeSvg } from "@/lib/presentation";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

type GeneratedQuiz = { question: string; options: string[]; correctAnswer: number };
type GeneratedLesson = {
  title: string;
  description?: string;
  estimatedMinutes?: number;
  paragraphs: string[];
  quiz?: GeneratedQuiz[];
  visual?: { svg?: unknown };
};
type ParsedLesson = {
  title: string;
  description?: string;
  source: string;
  estimatedMinutes?: number;
  paragraphs: string[];
  quiz: GeneratedQuiz[];
  svg: string | null;
};
type GeneratedBook = {
  category: { name: string; slug?: string };
  lessons: GeneratedLesson[];
};

const MAX_LESSONS = 8;
const COLORS = ["indigo", "purple", "emerald", "rose", "blue", "amber"];

export const maxDuration = 300;

const systemPrompt = `You are a microlearning content author for an app called MindVault.
Given a source and, when available, its supplied article text, create a short course based on its key ideas. For a URL source, use only the supplied extracted page text; do not claim access to anything not included.
Respond with ONLY a JSON object, no prose, in this exact shape:
{
  "category": { "name": "Short category name for the book's topic", "slug": "kebab-case-slug" },
  "lessons": [
    {
      "title": "Lesson title",
      "description": "One sentence summary",
      "source": "The exact source label supplied by the user",
      "estimatedMinutes": 3,
      "paragraphs": ["Short, clear paragraph", "Another paragraph"],
      "quiz": [
        { "question": "Question text", "options": ["A", "B", "C", "D"], "correctAnswer": 0 }
      ],
      "visual": { "kind": "flowchart | workflow | comparison | cycle | timeline | labeled illustration | chart", "svg": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 320 180'>...</svg>" }
    }
  ]
}
Create 5 lessons. Each lesson has 2-4 short paragraphs (2-5 minutes read) and 1 quiz question for about half of the lessons; omit "quiz" for the others. correctAnswer is the zero-based index of the correct option.
Include "source" for every lesson and use the exact source label supplied by the user. Do not invent chapter names, page numbers, authors, URLs, or other citation details that were not supplied. For idea prompts, identify the prompt as the source.
Every lesson MUST include a topic-specific visual. Choose the best format for that lesson: use a flowchart or workflow for steps and decisions, a cycle for repeating processes, a comparison for related concepts, a timeline for sequences over time, a chart for data, or a labeled illustration for objects and systems. Make the visual teach the actual lesson idea; do not use a generic decorative icon. Use clear arrows and concise labels where they explain relationships. "svg" must be one self-contained SVG with viewBox 0 0 320 180, bold vibrant fills, at most 6 short text labels of 3 words or fewer, no scripts, no external images, and under 1500 characters. Use single quotes for SVG attributes so the JSON stays valid.`;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function isPrivateAddress(address: string): boolean {
  if (isIP(address) === 4) {
    const [a, b] = address.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224;
  }
  const normalized = address.toLowerCase();
  return normalized === "::1" || normalized === "::" || normalized.startsWith("fc") || normalized.startsWith("fd") || normalized.startsWith("fe80:") || normalized.startsWith("::ffff:0.") || normalized.startsWith("::ffff:10.") || normalized.startsWith("::ffff:100.") || normalized.startsWith("::ffff:127.") || normalized.startsWith("::ffff:169.254.") || normalized.startsWith("::ffff:172.") || normalized.startsWith("::ffff:192.168.");
}

async function validatePublicUrl(value: string): Promise<URL> {
  let url: URL;
  try { url = new URL(value); } catch { throw new Error("Enter a valid public website URL."); }
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("Website sources must use a public HTTPS URL.");
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) throw new Error("Private or local website addresses cannot be used.");
  const literalHost = host.replace(/^\[|\]$/g, "");
  if (isIP(literalHost)) throw new Error("Use a public website domain instead of an IP address.");
  const addresses = await lookup(host, { all: true });
  if (!addresses.length || addresses.some(({ address }) => isPrivateAddress(address))) throw new Error("Private or local website addresses cannot be used.");
  return url;
}

async function readWebsiteText(inputUrl: string): Promise<string> {
  let url = await validatePublicUrl(inputUrl);
  let response: Response | undefined;
  for (let redirects = 0; redirects <= 3; redirects++) {
    response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(20_000), headers: { Accept: "text/html" } });
    if (![301, 302, 303, 307, 308].includes(response.status)) break;
    const location = response.headers.get("location");
    if (!location || redirects === 3) throw new Error("The website redirected too many times.");
    url = await validatePublicUrl(new URL(location, url).toString());
  }
  if (!response?.ok) throw new Error(`Could not fetch website (HTTP ${response?.status ?? "unknown"}).`);
  if (!(response.headers.get("content-type") ?? "").toLowerCase().includes("text/html")) throw new Error("That URL did not return an HTML article page.");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("The website returned an empty page.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 500_000) { await reader.cancel(); throw new Error("The webpage is too large to process (limit: 500 KB)."); }
    chunks.push(value);
  }
  const html = new TextDecoder().decode(Buffer.concat(chunks));
  const text = html
    .replace(/<(script|style|noscript|svg)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(br|\/p|\/div|\/article|\/h[1-6]|\/li)>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/&quot;|&#34;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/[ \t]+/g, " ").replace(/\n\s*/g, "\n").trim().slice(0, 20_000);
  if (text.length < 300) throw new Error("Could not extract enough article text from that page. Paste the article text using the Article source option instead.");
  return text;
}

function isValidQuiz(q: GeneratedQuiz): boolean {
  return (
    typeof q.question === "string" &&
    Array.isArray(q.options) &&
    q.options.length >= 2 &&
    typeof q.correctAnswer === "number" &&
    q.correctAnswer >= 0 &&
    q.correctAnswer < q.options.length
  );
}

function parseJsonLoose<T>(text: string): T {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1) {
    throw new Error("The LLM did not return JSON.");
  }
  const raw = text.slice(start, end + 1);
  try {
    return JSON.parse(raw) as T;
  } catch (error) {
    try {
      // Fixes LLM mistakes such as missing commas, unescaped quotes, and trailing commas.
      return JSON.parse(jsonrepair(raw)) as T;
    } catch {
      console.error("Unparseable LLM JSON:", raw.slice(0, 3000));
      throw error;
    }
  }
}

async function ensureLessonVisuals(
  book: ReturnType<typeof parseBook>,
): Promise<{ book: ReturnType<typeof parseBook>; warnings: string[] }> {
  const missing = book.lessons.filter((lesson) => !lesson.svg);
  if (missing.length === 0) return { book, warnings: [] };

  const { model: modelName, provider } = await resolveLLMConfig();

  try {
    const visualPrompt = `Create one concise, topic-specific SVG teaching diagram for each lesson below. Choose the best format for each: flowchart or workflow for steps and decisions, cycle for repeating processes, comparison for related concepts, timeline for sequences, chart for data, or labeled illustration for objects and systems. Do not make decorative generic icons. Return ONLY valid JSON in this shape: {"visuals":[{"title":"exact lesson title","svg":"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 320 180'>...</svg>"}]}. Each SVG must be self-contained, under 1500 characters, with vibrant fills, clear arrows or relationships, at most 6 short labels of 3 words or fewer, no scripts and no external images. Use single quotes for SVG attributes. Lessons:\n${missing.map((lesson) => `Title: ${lesson.title}\nSummary: ${lesson.description ?? ""}\nKey ideas: ${lesson.paragraphs.join(" ")}`).join("\n\n")}`;
    const response = await callActiveLLM(
      "You create clear, accurate educational SVG diagrams. Return only the requested JSON.",
      visualPrompt,
      4000,
    );
    const parsed = parseJsonLoose<{ visuals?: { title?: string; svg?: unknown }[] }>(response);
    const svgByTitle = new Map(
      (parsed.visuals ?? [])
        .filter((visual): visual is { title: string; svg: string } =>
          typeof visual.title === "string" &&
          typeof visual.svg === "string" &&
          isSafeSvg(visual.svg),
        )
        .map((visual) => [visual.title.trim().toLowerCase(), visual.svg.trim()]),
    );
    const missingLessons = missing.filter((lesson) => !svgByTitle.has(lesson.title.trim().toLowerCase()));
    const resultBook = {
      ...book,
      lessons: book.lessons.map((lesson) => ({
        ...lesson,
        svg:
          lesson.svg ??
          svgByTitle.get(lesson.title.trim().toLowerCase()) ??
          builtinIllustration(`${lesson.title} ${lesson.description ?? ""}`, "teal"),
      })),
    };
    return {
      book: resultBook,
      warnings: missingLessons.length
        ? [`LLM model "${modelName}" (${provider}) did not return a usable diagram for ${missingLessons.map((lesson) => `"${lesson.title}"`).join(", ")}. Built-in visuals were used for those lessons.`]
        : [],
    };
  } catch (error) {
    console.warn("Could not generate all lesson diagrams; using built-in visual fallback:", error);
    return {
      book: {
        ...book,
        lessons: book.lessons.map((lesson) => ({
          ...lesson,
          svg: lesson.svg ?? builtinIllustration(`${lesson.title} ${lesson.paragraphs.join(" ")}`, "teal"),
        })),
      },
      warnings: [`Diagram generation failed for LLM model "${modelName}" (${provider}): ${error instanceof Error ? error.message : "unknown error"}. Built-in visuals were used where needed.`],
    };
  }
}

function parseBook(text: string, sourceTitle: string): { category: GeneratedBook["category"]; lessons: ParsedLesson[] } {
  const data = parseJsonLoose<GeneratedBook>(text);

  if (!data.category?.name || !Array.isArray(data.lessons)) {
    throw new Error("The LLM response is missing a category or lessons.");
  }

  // The model does not always follow the schema, so check each field's type before using it.
  const lessons = data.lessons
    .filter((l) => l && typeof l.title === "string" && l.title.trim() !== "")
    .map((l) => ({
      title: l.title,
      description: typeof l.description === "string" ? l.description : undefined,
      source: sourceTitle,
      estimatedMinutes: typeof l.estimatedMinutes === "number" ? l.estimatedMinutes : undefined,
      paragraphs: Array.isArray(l.paragraphs)
        ? l.paragraphs.filter((p): p is string => typeof p === "string" && p.trim() !== "")
        : [],
      quiz: Array.isArray(l.quiz) ? l.quiz.filter((q) => q && isValidQuiz(q)) : [],
      svg:
        typeof l.visual?.svg === "string" && isSafeSvg(l.visual.svg) ? l.visual.svg.trim() : null,
    }))
    .filter((l) => l.paragraphs.length > 0)
    .slice(0, MAX_LESSONS);
  if (lessons.length === 0) {
    throw new Error("The LLM response contained no usable lessons.");
  }

  return { category: data.category, lessons };
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const sourceType = typeof body.sourceType === "string" ? body.sourceType : "book";
    const sourceInput = typeof body.source === "string" ? body.source.trim() : typeof body.bookTitle === "string" ? body.bookTitle.trim() : "";
    const suppliedText = typeof body.content === "string" ? body.content.trim() : "";
    if (!["book", "website", "article", "idea"].includes(sourceType)) {
      return NextResponse.json({ error: "Choose a book, website, article, or idea source." }, { status: 400 });
    }
    if (!sourceInput) return NextResponse.json({ error: "A source title, URL, or idea is required." }, { status: 400 });
    if (sourceInput.length > 500 || suppliedText.length > 20_000) return NextResponse.json({ error: "Source title must be under 500 characters and article text under 20,000 characters." }, { status: 400 });

    const sourceLabel = `${sourceType === "website" ? "Website" : sourceType === "article" ? "Article" : sourceType === "idea" ? "Idea" : "Book"}: ${sourceInput}`;
    let sourceText = suppliedText;
    if (sourceType === "website") {
      sourceText = await readWebsiteText(sourceInput);
    } else if (sourceType === "article" && sourceText.length < 200) {
      return NextResponse.json({ error: "Paste at least 200 characters of article text so the LLM has source material to work from." }, { status: 400 });
    }

    const userPrompt = [
      `Source type: ${sourceType}`,
      `Source label: ${sourceLabel}`,
      sourceType === "book" ? "Create lessons from the book's known central ideas. Do not pretend to quote or reproduce the book." : "",
      sourceType === "idea" ? "Develop this idea into a practical, accurate mini-course. Clearly distinguish established facts from suggestions." : "",
      sourceText ? `Supplied source text:\n${sourceText}` : "",
    ].filter(Boolean).join("\n\n");
    let book: ReturnType<typeof parseBook>;
    try {
      // Lessons include SVG diagrams, so allow a longer reply than the default.
      book = parseBook(await callActiveLLM(systemPrompt, userPrompt, 8000), sourceLabel);
    } catch (firstError) {
      if (!(firstError instanceof SyntaxError)) throw firstError;
      // The model produced invalid JSON; ask once more and point out the problem.
      const retryPrompt = `${userPrompt}\n\nYour previous reply was not valid JSON (${firstError.message}). Reply again with ONLY valid JSON in the required shape.`;
      book = parseBook(await callActiveLLM(systemPrompt, retryPrompt, 8000), sourceLabel);
    }
    const visualResult = await ensureLessonVisuals(book);
    book = visualResult.book;

    const categoryName = book.category.name.trim();
    // Same find-or-create rules as prisma/seed.ts: categories by name, lessons by title.
    let category = await prisma.category.findFirst({ where: { name: categoryName } });
    if (!category) {
      const count = await prisma.category.count();
      category = await prisma.category.create({
        data: {
          name: categoryName,
          slug: slugify(book.category.slug || categoryName),
          color: COLORS[count % COLORS.length],
          order: count + 1,
        },
      });
    }

    let created = 0;
    let skipped = 0;
    for (let index = 0; index < book.lessons.length; index++) {
      const item = book.lessons[index];
      const existing = await prisma.lesson.findFirst({ where: { title: item.title } });
      if (existing) {
        skipped += 1;
        continue;
      }

      const quizzes = item.quiz ?? [];
      await prisma.lesson.create({
        data: {
          title: item.title,
          slug: slugify(item.title),
          description: item.description || null,
          categoryId: category.id,
          estimatedMinutes: item.estimatedMinutes || 3,
          order: index + 1,
          isPublished: false,
          contents: {
            create: [
              { type: "source", content: item.source, order: -1 },
              ...(item.svg ? [{ type: "visual", content: item.svg, order: 0 }] : []),
              ...item.paragraphs.map((p, i) => ({
                type: "text",
                content: p,
                order: i + 1,
              })),
              ...quizzes.map((q, i) => ({
                type: "quiz",
                content: JSON.stringify({
                  question: q.question,
                  options: q.options,
                  correctAnswer: q.correctAnswer,
                }),
                order: item.paragraphs.length + i + 1,
              })),
            ],
          },
        },
      });
      created += 1;
    }

    return NextResponse.json({
      category: { id: category.id, name: category.name },
      created,
      skipped,
      pendingReview: true,
      warnings: visualResult.warnings,
    });
  } catch (error) {
    console.error("Generate book error:", error);
    const message = error instanceof Error ? error.message : "Failed to generate content";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
