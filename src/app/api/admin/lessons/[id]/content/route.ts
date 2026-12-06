import { getActiveSession } from "@/lib/account-access";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { isSafeSvg } from "@/lib/presentation";

type QuizInput = { question: string; options: string[]; correctAnswer: number };

function cleanList(value: unknown, min: number, max: number): string[] | null {
  if (!Array.isArray(value)) return null;
  const items = value.filter((item): item is string => typeof item === "string" && item.trim().length > 0).map((item) => item.trim());
  return items.length >= min && items.length <= max ? items : null;
}

function cleanQuiz(value: unknown): QuizInput | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "object") return undefined;
  const raw = value as Record<string, unknown>;
  const question = typeof raw.question === "string" ? raw.question.trim() : "";
  const options = cleanList(raw.options, 2, 5);
  const correctAnswer = raw.correctAnswer;
  if (!question || !options || typeof correctAnswer !== "number" || !Number.isInteger(correctAnswer) || correctAnswer < 0 || correctAnswer >= options.length) return undefined;
  return { question, options, correctAnswer };
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const session = await getActiveSession();
  if (!session || session.user.role !== "ADMIN") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await req.json();
    const paragraphs = cleanList(body.paragraphs, 1, 10);
    const keyTakeaways = cleanList(body.keyTakeaways, 1, 10);
    const quiz = cleanQuiz(body.quiz);
    const visualSvg = body.visualSvg === undefined ? undefined : body.visualSvg === null ? null : typeof body.visualSvg === "string" ? body.visualSvg.trim() : "invalid";

    if (!paragraphs || !keyTakeaways || quiz === undefined) {
      return NextResponse.json({ error: "Provide at least one paragraph, one takeaway, and a valid quiz (or null to remove it)." }, { status: 400 });
    }
    if (visualSvg === "invalid" || (typeof visualSvg === "string" && visualSvg && (!isSafeSvg(visualSvg) || /<image\b|<use\b|\bhref\s*=|url\s*\(/i.test(visualSvg)))) {
      return NextResponse.json({ error: "The visual must be a safe, self-contained SVG." }, { status: 400 });
    }
    const exists = await prisma.lesson.findUnique({ where: { id: params.id }, select: { id: true } });
    if (!exists) return NextResponse.json({ error: "Lesson not found" }, { status: 404 });

    await prisma.$transaction(async (tx) => {
      const types = ["text", "takeaways", "quiz", ...(visualSvg !== undefined ? ["visual", "illustration"] : [])];
      await tx.lessonContent.deleteMany({ where: { lessonId: params.id, type: { in: types } } });
      const rows = [
        ...(typeof visualSvg === "string" && visualSvg ? [{ lessonId: params.id, type: "visual", content: visualSvg, order: 0 }] : []),
        { lessonId: params.id, type: "takeaways", content: JSON.stringify(keyTakeaways), order: 1 },
        ...paragraphs.map((content, index) => ({ lessonId: params.id, type: "text", content, order: index + 2 })),
        ...(quiz ? [{ lessonId: params.id, type: "quiz", content: JSON.stringify(quiz), order: paragraphs.length + 2 }] : []),
      ];
      await tx.lessonContent.createMany({ data: rows });
      await tx.lesson.update({ where: { id: params.id }, data: { content: paragraphs.join("\n\n"), summary: keyTakeaways.join("\n") } });
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Update lesson content error:", error);
    return NextResponse.json({ error: "Could not save the lesson content" }, { status: 500 });
  }
}
