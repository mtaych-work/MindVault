import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const lessons = await prisma.lesson.findMany({
    where: session.user.role === "ADMIN" ? {} : { isPublished: true },
    include: {
      category: true,
      contents: {
        orderBy: { order: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ lessons });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);

  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { title, slug, categoryId, readTime, description, source } = await req.json();

    if (!title || !categoryId) {
      return NextResponse.json(
        { error: "Title and category are required" },
        { status: 400 }
    );
    }
    if (typeof source === "string" && source.trim().length > 2000) {
      return NextResponse.json({ error: "Source must be 2,000 characters or fewer" }, { status: 400 });
    }

    const generatedSlug = String(slug || title).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

    const lesson = await prisma.lesson.create({
      data: {
        title,
        slug: generatedSlug,
        categoryId,
        estimatedMinutes: Number.isFinite(Number(readTime)) && Number(readTime) > 0 ? Math.floor(Number(readTime)) : 5,
        description: description || null,
        ...(typeof source === "string" && source.trim() ? { contents: { create: { type: "source", content: source.trim(), order: -1 } } } : {}),
      },
    });

    return NextResponse.json({ lesson }, { status: 201 });
  } catch (error) {
    console.error("Create lesson error:", error);
    return NextResponse.json(
      { error: "Failed to create lesson" },
      { status: 500 }
    );
  }
}
