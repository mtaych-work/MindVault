import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

type Context = { params: { id: string } };

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  return session?.user.role === "ADMIN" ? session : null;
}

export async function PATCH(_req: Request, { params }: Context) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const lesson = await prisma.lesson.findFirst({ where: { id: params.id, isPublished: false } });
    if (!lesson) return NextResponse.json({ error: "Pending lesson not found" }, { status: 404 });
    const published = await prisma.lesson.update({
      where: { id: lesson.id },
      data: { isPublished: true },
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
