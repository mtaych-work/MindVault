import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  let sampleIds: string[] = [];
  try {
    const parsed: unknown = JSON.parse(cookies().get("mindvault-guest-lessons")?.value ?? "[]");
    if (Array.isArray(parsed)) sampleIds = parsed.filter((id): id is string => typeof id === "string").slice(0, 10);
  } catch { sampleIds = []; }
  if (!sampleIds.includes(params.id)) return NextResponse.json({ error: "Lesson is not in your guest sample" }, { status: 404 });

  const lesson = await prisma.lesson.findFirst({
    where: { id: params.id, isPublished: true },
    include: { category: true, contents: { orderBy: { order: "asc" } } },
  });
  if (!lesson) return NextResponse.json({ error: "Lesson not found" }, { status: 404 });

  const sampleLessons = await prisma.lesson.findMany({
    where: { id: { in: sampleIds }, isPublished: true },
    select: { id: true, title: true, category: { select: { name: true } }, contents: { where: { type: "quiz" }, select: { id: true, content: true } } },
  });
  const currentIndex = sampleIds.indexOf(lesson.id);
  const byId = new Map(sampleLessons.map((item) => [item.id, item]));
  const next = sampleIds.slice(currentIndex + 1).map((id) => byId.get(id)).find(Boolean);
  const quickChallenges = sampleLessons.flatMap((candidate) => candidate.contents.flatMap((item) => {
    try {
      const quiz = JSON.parse(item.content) as { question?: string; options?: unknown; correctAnswer?: number };
      if (candidate.id === lesson.id || typeof quiz.question !== "string" || !Array.isArray(quiz.options) || !quiz.options.every((option) => typeof option === "string") || typeof quiz.correctAnswer !== "number") return [];
      return [{ id: item.id, lessonId: candidate.id, lessonTitle: candidate.title, categoryName: candidate.category.name, question: quiz.question, options: quiz.options as string[], correctAnswer: quiz.correctAnswer }];
    } catch { return []; }
  }));
  return NextResponse.json({ lesson, nextLesson: next ? { id: next.id, title: next.title, categoryName: next.category.name } : null, viewerId: "", quickChallenges: quickChallenges.slice(0, 6), learningPath: null });
}
