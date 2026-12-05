import { getActiveSession } from "@/lib/account-access";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

type Context = { params: { id: string } };

async function requireAdmin() {
  const session = await getActiveSession();
  return session?.user.role === "ADMIN" ? session : null;
}

export async function PATCH(req: Request, { params }: Context) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json().catch(() => ({}));
    const categoryId = typeof body.categoryId === "string" ? body.categoryId : "";
    if (!categoryId) return NextResponse.json({ error: "Choose a category before approving this lesson" }, { status: 400 });
    const category = await prisma.category.findUnique({ where: { id: categoryId }, select: { id: true } });
    if (!category) return NextResponse.json({ error: "The selected category no longer exists. Refresh and choose another category." }, { status: 400 });
    const lesson = await prisma.lesson.findFirst({ where: { id: params.id, isPublished: false } });
    if (!lesson) return NextResponse.json({ error: "Pending lesson not found" }, { status: 404 });
    const published = await prisma.$transaction(async (tx) => {
      const updatedLesson = await tx.lesson.update({
        where: { id: lesson.id },
        data: { isPublished: true, categoryId: category.id },
      });
      await tx.lessonContent.deleteMany({ where: { lessonId: lesson.id, type: "course_group" } });
      return updatedLesson;
    });
    return NextResponse.json({ lesson: published });
  } catch (error) {
    console.error("Approve lesson error:", error);
    return NextResponse.json({ error: "Could not approve lesson" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: Context) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const lesson = await prisma.lesson.findFirst({ where: { id: params.id, isPublished: false }, select: { id: true } });
    if (!lesson) return NextResponse.json({ error: "Pending lesson not found" }, { status: 404 });
    await prisma.lesson.delete({ where: { id: lesson.id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Reject lesson error:", error);
    return NextResponse.json({ error: "Could not reject lesson" }, { status: 500 });
  }
}
