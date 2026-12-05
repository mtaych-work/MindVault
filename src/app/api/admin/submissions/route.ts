import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getActiveSession } from "@/lib/account-access";

export async function GET() {
  const session = await getActiveSession();
  if (!session || session.user.role !== "ADMIN") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const submissions = await prisma.courseSubmission.findMany({
    where: { status: "PENDING" },
    include: { user: { select: { name: true, email: true } } },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({ submissions: submissions.map(({ draftContent, ...submission }) => ({ ...submission, draft: (() => { try { return JSON.parse(draftContent); } catch { return null; } })() })) });
}
