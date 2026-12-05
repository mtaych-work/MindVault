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
      if (!lesson || typeof lesson.title !== "string" || !lesson.title.trim() || !Array.isArray(lesson.paragraphs) || lesson.paragraphs.length < 2 || !lesson.paragraphs.every((paragraph) => typeof paragraph === "string")) return null;
      if (!Array.isArray(lesson.keyTakeaways) || lesson.keyTakeaways.length < 3 || !lesson.keyTakeaways.every((item) => typeof item === "string")) return null;
      if (!Array.isArray(lesson.quiz) || !lesson.quiz.length || !lesson.quiz.every((quiz) => quiz && typeof quiz.question === "string" && Array.isArray(quiz.options) && quiz.options.length >= 2 && quiz.options.every((option) => typeof option === "string") && Number.isInteger(quiz.correctAnswer) && quiz.correctAnswer >= 0 && quiz.correctAnswer < quiz.options.length)) return null;
      if (lesson.svg && (!isSafeSvg(lesson.svg) || /<image\b|<use\b|\bhref\s*=|url\s*\(/i.test(lesson.svg))) return null;
    }
    return value;
  } catch { return null; }
}

function fingerprint(lesson: DraftLesson): string {
  return [lesson.title, lesson.description ?? "", ...lesson.paragraphs].map((part) => part.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim()).join("\n");
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const session = await getActiveSession();
  if (!session || session.user.role !== "ADMIN") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await req.json();
    if (body.action !== "approve" && body.action !== "reject") return NextResponse.json({ error: "Choose approve or reject" }, { status: 400 });
    const submission = await prisma.courseSubmission.findUnique({ where: { id: params.id } });
    if (!submission || submission.status !== "PENDING") return NextResponse.json({ error: "Pending learner submission not found" }, { status: 404 });

    if (body.action === "reject") {
      await prisma.courseSubmission.update({ where: { id: submission.id }, data: { status: "REJECTED", reviewedById: session.user.id, reviewedAt: new Date() } });
      return NextResponse.json({ status: "REJECTED" });
    }

    const draft = parseDraft(submission.draftContent);
    if (!draft) return NextResponse.json({ error: "This submission draft is incomplete and cannot be published." }, { status: 422 });
    const existingCategory = await prisma.category.findFirst({
      where: { name: draft.category.name.trim() },
      select: { id: true },
    });
    const existingLessons = existingCategory
      ? await prisma.lesson.findMany({
          where: { categoryId: existingCategory.id },
          select: {
            title: true,
            description: true,
            contents: {
              where: { type: "text" },
              select: { content: true },
              orderBy: { order: "asc" },
            },
          },
        })
      : [];
    const known = new Set(existingLessons.map((lesson) =>
      [lesson.title, lesson.description ?? "", ...lesson.contents.map((item) => item.content)]
        .map((part) => part.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim())
        .join("\n"),
    ));
    const lessonsToPublish = draft.lessons.filter((lesson) => !known.has(fingerprint(lesson)));
    if (!lessonsToPublish.length) return NextResponse.json({ error: "All lessons in this submission already exist. Reject it or review the library before approving." }, { status: 409 });

    await prisma.$transaction(async (tx) => {
      let category = await tx.category.findFirst({ where: { name: draft.category.name.trim() } });
      if (!category) {
        const count = await tx.category.count();
        const slug = (draft.category.slug || draft.category.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
        const colors = ["indigo", "purple", "emerald", "rose", "blue", "amber"];
        category = await tx.category.create({ data: { name: draft.category.name.trim(), slug, color: colors[count % colors.length], order: count + 1 } });
      }
      const lastLesson = await tx.lesson.findFirst({ where: { categoryId: category.id }, orderBy: { order: "desc" }, select: { order: true } });
      let order = lastLesson?.order ?? 0;
      for (const item of lessonsToPublish) {
        order += 1;
        await tx.lesson.create({
          data: {
            title: item.title,
            slug: item.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""),
            description: item.description || null,
            content: item.paragraphs.join("\n\n"),
            summary: item.keyTakeaways.join("\n"),
            categoryId: category.id,
            estimatedMinutes: item.estimatedMinutes || 3,
            order,
            isPublished: true,
            contents: { create: [
              { type: "source", content: item.source || submission.sourceSummary, order: -1 },
              ...(item.svg ? [{ type: "visual", content: item.svg, order: 0 }] : []),
              { type: "takeaways", content: JSON.stringify(item.keyTakeaways), order: 1 },
              ...item.paragraphs.map((content, index) => ({ type: "text", content, order: index + 2 })),
              ...item.quiz.map((quiz, index) => ({ type: "quiz", content: JSON.stringify(quiz), order: item.paragraphs.length + index + 2 })),
            ] },
          },
        });
      }
      await tx.courseSubmission.update({ where: { id: submission.id }, data: { status: "APPROVED", reviewedById: session.user.id, reviewedAt: new Date() } });
    });
    return NextResponse.json({ status: "APPROVED", published: lessonsToPublish.length, skipped: draft.lessons.length - lessonsToPublish.length });
  } catch (error) {
    console.error("Review learner submission error:", error);
    return NextResponse.json({ error: "Could not review learner submission" }, { status: 500 });
  }
}
