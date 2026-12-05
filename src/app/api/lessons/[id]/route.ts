import { getActiveSession } from "@/lib/account-access";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET(
  req: Request,
  { params }: { params: { id: string } }
) {
  const session = await getActiveSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const lesson = await prisma.lesson.findUnique({
    where: { id: params.id },
    include: {
      category: true,
      contents: { orderBy: { order: "asc" } },
    },
  });

  const isAdmin = session.user.role === "ADMIN";
  if (!lesson || (!lesson.isPublished && !isAdmin)) {
    return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
  }

  const [user, completed] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { interests: true, recommendationMode: true },
    }),
    prisma.progress.findMany({
      where: { userId: session.user.id, completed: true },
      select: { lessonId: true },
    }),
  ]);
  let interests: string[] = [];
  try {
    const parsed: unknown = JSON.parse(user?.interests ?? "[]");
    if (Array.isArray(parsed)) interests = parsed.filter((item): item is string => typeof item === "string");
  } catch {
    interests = [];
  }
  const lessons = await prisma.lesson.findMany({
    where: { isPublished: true },
    orderBy: [{ categoryId: "asc" }, { order: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      title: true,
      categoryId: true,
      order: true,
      createdAt: true,
      category: { select: { name: true } },
      contents: { where: { type: "quiz" }, select: { id: true, content: true }, take: 1 },
    },
  });
  const preferred = user?.recommendationMode === "RANDOM" || interests.length === 0
    ? lessons
    : lessons.filter((candidate) => interests.includes(candidate.categoryId));
  const eligible = preferred.length ? preferred : lessons;
  const completedIds = new Set(completed.map((item) => item.lessonId));
  const eligibleOthers = eligible.filter((candidate) => candidate.id !== lesson.id);
  const uncompleted = eligibleOthers.filter((candidate) => !completedIds.has(candidate.id));
  let nextPool = uncompleted.length ? uncompleted : eligibleOthers;

  const requestedPathId = new URL(req.url).searchParams.get("path");
  const pathLessons = requestedPathId === lesson.categoryId
    ? lessons.filter((candidate) => candidate.categoryId === requestedPathId)
    : [];
  const isContinuingPath = pathLessons.length > 0;
  const pathIndex = pathLessons.findIndex((candidate) => candidate.id === lesson.id);
  const pathNext = isContinuingPath && pathIndex >= 0 ? pathLessons[pathIndex + 1] ?? null : null;

  if (user?.recommendationMode !== "RANDOM") {
    const sameTopicNext = nextPool.find((candidate) =>
      candidate.categoryId === lesson.categoryId && candidate.order > lesson.order,
    );
    if (sameTopicNext) nextPool = [sameTopicNext];
  }
  const nextLesson = isContinuingPath
    ? pathNext
    : nextPool.length ? nextPool[Math.floor(Math.random() * nextPool.length)] : null;
  const learningPath = lessons.filter((candidate) => candidate.categoryId === lesson.categoryId);
  const quickChallenges = eligibleOthers.flatMap((candidate) => {
    const quizContent = candidate.contents[0];
    if (!quizContent) return [];
    try {
      const quiz = JSON.parse(quizContent.content) as { question?: string; options?: unknown; correctAnswer?: number };
      if (typeof quiz.question !== "string" || !Array.isArray(quiz.options) || !quiz.options.every((option) => typeof option === "string") || typeof quiz.correctAnswer !== "number" || quiz.correctAnswer < 0 || quiz.correctAnswer >= quiz.options.length) return [];
      return [{ id: quizContent.id, lessonId: candidate.id, lessonTitle: candidate.title, categoryName: candidate.category.name, question: quiz.question, options: quiz.options as string[], correctAnswer: quiz.correctAnswer }];
    } catch {
      return [];
    }
  });
  for (let index = quickChallenges.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [quickChallenges[index], quickChallenges[swapIndex]] = [quickChallenges[swapIndex], quickChallenges[index]];
  }

  return NextResponse.json({
    lesson,
    nextLesson: nextLesson ? { id: nextLesson.id, title: nextLesson.title, categoryName: nextLesson.category.name } : null,
    viewerId: session.user.id,
    quickChallenges: quickChallenges.slice(0, 6),
    learningPath: {
      categoryName: lesson.category.name,
      position: Math.max(learningPath.findIndex((item) => item.id === lesson.id) + 1, 1),
      total: learningPath.length,
      completed: learningPath.filter((item) => completedIds.has(item.id)).length,
    },
  });
}

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } },
) {
  const session = await getActiveSession();
  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const data: { title?: string; slug?: string; categoryId?: string; estimatedMinutes?: number } = {};
    const hasSource = Object.prototype.hasOwnProperty.call(body, "source") && typeof body.source === "string";
    const source = hasSource ? body.source.trim() as string : undefined;
    if (source && source.length > 2000) {
      return NextResponse.json({ error: "Source must be 2,000 characters or fewer" }, { status: 400 });
    }
    if (typeof body.title === "string" && body.title.trim()) {
      data.title = body.title.trim();
      data.slug = typeof body.slug === "string"
        ? body.slug.trim().toLowerCase()
        : body.title.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    } else if (typeof body.slug === "string") {
      data.slug = body.slug.trim().toLowerCase();
    }
    if (data.slug !== undefined && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.slug)) {
      return NextResponse.json({ error: "Slug must use lowercase letters, numbers, and hyphens" }, { status: 400 });
    }
    if (typeof body.categoryId === "string" && body.categoryId) data.categoryId = body.categoryId;
    const minutes = Number(body.readTime ?? body.estimatedMinutes);
    if (Number.isFinite(minutes) && minutes > 0) data.estimatedMinutes = Math.floor(minutes);
    if (Object.keys(data).length === 0 && !hasSource) {
      return NextResponse.json({ error: "No lesson changes were provided" }, { status: 400 });
    }
    const lesson = await prisma.$transaction(async (tx) => {
      const updated = Object.keys(data).length
        ? await tx.lesson.update({ where: { id: params.id }, data })
        : await tx.lesson.findUniqueOrThrow({ where: { id: params.id } });
      if (hasSource) {
        const existingSource = await tx.lessonContent.findFirst({ where: { lessonId: params.id, type: "source" } });
        if (source) {
          if (existingSource) {
            await tx.lessonContent.update({ where: { id: existingSource.id }, data: { content: source } });
          } else {
            await tx.lessonContent.create({ data: { lessonId: params.id, type: "source", content: source, order: -1 } });
          }
        } else if (existingSource) {
          await tx.lessonContent.delete({ where: { id: existingSource.id } });
        }
      }
      return updated;
    });
    return NextResponse.json({ lesson });
  } catch (error) {
    console.error("Update lesson error:", error);
    return NextResponse.json({ error: "Could not update lesson" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: { id: string } }
) {
  const session = await getActiveSession();

  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await prisma.lesson.delete({
      where: { id: params.id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete lesson error:", error);
    return NextResponse.json(
      { error: "Failed to delete lesson" },
      { status: 500 }
    );
  }
}
