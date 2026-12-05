import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getActiveSession } from "@/lib/account-access";
import { isSafeSvg } from "@/lib/presentation";

type DraftLesson = {
  title: string;
  description?: string;
  source: string;
  estimatedMinutes?: number;
  paragraphs: string[];
  quiz: { question: string; options: string[]; correctAnswer: number }[];
  keyTakeaways: string[];
  svg: string | null;
};
type CourseDraft = { category: { name: string; slug?: string }; lessons: DraftLesson[] };

function parseDraft(raw: string): CourseDraft | null {
  try {
    const value = JSON.parse(raw) as CourseDraft;
    if (!value.category || typeof value.category.name !== "string" || !Array.isArray(value.lessons) || !value.lessons.length) return null;
    for (const lesson of value.lessons) {
      if (!lesson || typeof lesson.title !== "string" || !lesson.title.trim() || !Array.isArray(lesson.paragraphs) || lesson.paragraphs.length < 1 || !lesson.paragraphs.every((paragraph) => typeof paragraph === "string")) return null;
      if (!Array.isArray(lesson.keyTakeaways) || lesson.keyTakeaways.length < 3 || !lesson.keyTakeaways.every((item) => typeof item === "string")) return null;
      if (!Array.isArray(lesson.quiz) || !lesson.quiz.length || !lesson.quiz.every((quiz) => quiz && typeof quiz.question === "string" && Array.isArray(quiz.options) && quiz.options.length >= 2 && quiz.options.every((option) => typeof option === "string") && Number.isInteger(quiz.correctAnswer) && quiz.correctAnswer >= 0 && quiz.correctAnswer < quiz.options.length)) return null;
    }
    return {
      ...value,
      lessons: value.lessons.map((lesson) => ({
        ...lesson,
        svg: lesson.svg && isSafeSvg(lesson.svg) && !/<image\b|<use\b|\bhref\s*=|url\s*\(/i.test(lesson.svg) ? lesson.svg : null,
      })),
    };
  } catch { return null; }
}

function lessonFingerprint(parts: string[]): string {
  return parts.map((part) => part.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim()).join("\n");
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const session = await getActiveSession();
  if (!session || session.user.role !== "ADMIN") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await req.json();
    if (!["reject", "approveLesson", "rejectLesson"].includes(body.action)) return NextResponse.json({ error: "Choose a valid review action" }, { status: 400 });
    const submission = await prisma.courseSubmission.findUnique({ where: { id: params.id } });
    if (!submission || submission.status !== "PENDING") return NextResponse.json({ error: "Pending learner submission not found" }, { status: 404 });

    if (body.action === "approveLesson" || body.action === "rejectLesson") {
      const draft = parseDraft(submission.draftContent);
      if (!draft) return NextResponse.json({ error: "Generate this request before reviewing its lessons." }, { status: 422 });
      const index = body.lessonIndex;
      if (!Number.isInteger(index) || index < 0 || index >= draft.lessons.length) return NextResponse.json({ error: "This lesson is no longer awaiting review." }, { status: 409 });
      const lesson = draft.lessons[index];
      if (typeof body.lessonTitle !== "string" || body.lessonTitle !== lesson.title) return NextResponse.json({ error: "The course changed. Refresh and review the current lesson list." }, { status: 409 });
      const selectedCategoryId = body.action === "approveLesson" && typeof body.categoryId === "string" ? body.categoryId : "";
      const selectedCategory = selectedCategoryId
        ? await prisma.category.findUnique({ where: { id: selectedCategoryId }, select: { id: true, name: true } })
        : null;
      if (selectedCategoryId && !selectedCategory) {
        return NextResponse.json({ error: "The selected category no longer exists. Refresh and choose another category." }, { status: 400 });
      }
      const targetCategoryName = selectedCategory?.name ?? draft.category.name.trim();

      const metadata = JSON.parse(submission.draftContent) as { _approvedLessonCount?: number };
      const approvedBefore = Number.isInteger(metadata._approvedLessonCount) ? metadata._approvedLessonCount! : 0;
      const approving = body.action === "approveLesson";
      const approvedAfter = approvedBefore + (approving ? 1 : 0);
      const remaining = draft.lessons.filter((_, lessonIndex) => lessonIndex !== index);
      const finalStatus = remaining.length ? "PENDING" : approvedAfter > 0 ? "APPROVED" : "REJECTED";

      if (approving) {
        const existingCategory = selectedCategory ?? await prisma.category.findFirst({
          where: { name: targetCategoryName },
          select: { id: true, name: true },
        });
        if (existingCategory) {
          const existingLessons = await prisma.lesson.findMany({
            where: { categoryId: existingCategory.id },
            select: {
              title: true,
              description: true,
              content: true,
              contents: { where: { type: "text" }, select: { content: true }, orderBy: { order: "asc" } },
            },
          });
          const wanted = lessonFingerprint([lesson.title, lesson.description ?? "", ...lesson.paragraphs]);
          const duplicate = existingLessons.some((existing) => lessonFingerprint([
            existing.title,
            existing.description ?? "",
            ...(existing.contents.length ? existing.contents.map((part) => part.content) : existing.content ? [existing.content] : []),
          ]) === wanted);
          if (duplicate) {
            return NextResponse.json({
              duplicate: true,
              error: `“${lesson.title}” matches an existing lesson in “${targetCategoryName}”. It was not published and remains in this request.`,
            }, { status: 409 });
          }
        }
      }

      await prisma.$transaction(async (tx) => {
        if (approving) {
          let category = selectedCategoryId
            ? await tx.category.findUnique({ where: { id: selectedCategoryId } })
            : await tx.category.findFirst({ where: { name: targetCategoryName } });
          if (!category) {
            const count = await tx.category.count();
            const colors = ["indigo", "purple", "emerald", "rose", "blue", "amber"];
            category = await tx.category.create({
              data: {
                name: draft.category.name.trim(),
                slug: (draft.category.slug || draft.category.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""),
                color: colors[count % colors.length],
                order: count + 1,
              },
            });
          }
          const lastLesson = await tx.lesson.findFirst({ where: { categoryId: category.id }, orderBy: { order: "desc" }, select: { order: true } });
          const order = (lastLesson?.order ?? 0) + 1;
          await tx.lesson.create({
            data: {
              title: lesson.title,
              slug: lesson.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""),
              description: lesson.description || null,
              content: lesson.paragraphs.join("\n\n"),
              summary: lesson.keyTakeaways.join("\n"),
              categoryId: category.id,
              estimatedMinutes: lesson.estimatedMinutes || 3,
              order,
              isPublished: true,
              contents: { create: [
                { type: "source", content: lesson.source || submission.sourceSummary, order: -1 },
                ...(lesson.svg ? [{ type: "visual", content: lesson.svg, order: 0 }] : []),
                { type: "takeaways", content: JSON.stringify(lesson.keyTakeaways), order: 1 },
                ...lesson.paragraphs.map((content, paragraphIndex) => ({ type: "text", content, order: paragraphIndex + 2 })),
                ...lesson.quiz.map((quiz, quizIndex) => ({ type: "quiz", content: JSON.stringify(quiz), order: lesson.paragraphs.length + quizIndex + 2 })),
              ] },
            },
          });
        }

        await tx.courseSubmission.update({
          where: { id: submission.id },
          data: {
            draftContent: JSON.stringify({ ...draft, lessons: remaining, _approvedLessonCount: approvedAfter }),
            status: finalStatus,
            reviewedById: remaining.length ? null : session.user.id,
            reviewedAt: remaining.length ? null : new Date(),
          },
        });
      });

      return NextResponse.json({
        status: finalStatus,
        action: body.action,
        remaining: remaining.length,
        published: approving ? 1 : 0,
        draft: remaining.length ? { ...draft, lessons: remaining, _approvedLessonCount: approvedAfter } : null,
      }, { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } });
    }

    if (body.action === "reject") {
      await prisma.courseSubmission.update({ where: { id: submission.id }, data: { status: "REJECTED", reviewedById: session.user.id, reviewedAt: new Date() } });
      return NextResponse.json({ status: "REJECTED" });
    }

    return NextResponse.json({ error: "Review each lesson individually." }, { status: 400 });
  } catch (error) {
    console.error("Review learner submission error:", error);
    return NextResponse.json({ error: "Could not review learner submission" }, { status: 500 });
  }
}
