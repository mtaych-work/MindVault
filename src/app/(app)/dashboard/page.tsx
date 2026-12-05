import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import prisma from "@/lib/prisma";
import { cn } from "@/lib/utils";
import ThemeToggle from "@/components/ThemeToggle";
import LessonCard from "@/components/LessonCard";
export default async function DashboardPage() {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  const [user, completedProgress] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      include: {
        progress: {
          include: { lesson: true },
          orderBy: { createdAt: "desc" },
          take: 5,
        },
      },
    }),
    prisma.progress.findMany({
      where: { userId: session.user.id, completed: true },
      select: { lessonId: true },
    }),
  ]);

  const categories = await prisma.category.findMany({
    orderBy: { order: "asc" },
    include: {
      lessons: {
        where: { isPublished: true },
        orderBy: { order: "asc" },
        select: {
          id: true,
          title: true,
          description: true,
          estimatedMinutes: true,
          contents: { where: { type: { in: ["visual", "source"] } }, select: { type: true, content: true }, orderBy: { order: "asc" }, take: 2 },
        },
      },
    },
  });
  const totalLessons = categories.reduce((sum, c) => sum + c.lessons.length, 0);
  const completedLessons = completedProgress.length;
  const progressPercent =
    totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
  const isAdmin = session.user.role === "ADMIN";
  let interestIds: string[] = [];
  try {
    const parsed: unknown = JSON.parse(user?.interests ?? "[]");
    if (Array.isArray(parsed)) interestIds = parsed.filter((item): item is string => typeof item === "string");
  } catch {
    interestIds = [];
  }
  const allLessons = categories.flatMap((category) =>
    category.lessons.map((lesson) => ({ ...lesson, categoryName: category.name, categoryColor: category.color, categoryId: category.id })),
  );
  const completedIds = new Set(completedProgress.map((item) => item.lessonId));
  const interestedPool = allLessons.filter((lesson) =>
    user?.recommendationMode === "RANDOM" || interestIds.length === 0 || interestIds.includes(lesson.categoryId),
  );
  const availablePool = (interestedPool.length ? interestedPool : allLessons).filter((lesson) => !completedIds.has(lesson.id));
  const recommendationPool = availablePool.length ? availablePool : (interestedPool.length ? interestedPool : allLessons);
  const recommendations = [...recommendationPool];
  for (let i = recommendations.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [recommendations[i], recommendations[j]] = [recommendations[j], recommendations[i]];
  }
  const featuredLessons = recommendations.slice(0, 3);
  const isRandomMode = user?.recommendationMode === "RANDOM";

  return (
    <div className="min-h-screen bg-[#f5f7f2] dark:bg-[#101a1a]">
      <nav className="sticky top-0 z-20 border-b border-gray-200 bg-white/85 backdrop-blur-xl dark:bg-[#172625]/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-700 text-lg text-white shadow-md">🧠</span>
              <span className="font-extrabold text-xl tracking-tight text-gray-900">Mind<span className="text-teal-700 dark:text-teal-300">Vault</span></span>
            </div>
            <div className="flex items-center gap-4">
              <ThemeToggle />
              {isAdmin && (
                <Link href="/admin" className="text-sm font-semibold text-teal-700 transition hover:text-teal-800 dark:text-teal-300 dark:hover:text-teal-200">
                  Admin
                </Link>
              )}
              <Link href="/profile" className="rounded-xl px-3 py-2 text-sm font-semibold text-gray-600 transition hover:bg-teal-50 hover:text-teal-800 dark:text-slate-300 dark:hover:bg-teal-300/10 dark:hover:text-teal-200">
                Profile
              </Link>
              <span className="text-sm text-gray-600">
                Welcome, {user?.name || "Learner"}
              </span>
              <button className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 transition-colors">
                Sign out
              </button>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="relative mb-8 overflow-hidden rounded-3xl bg-gradient-to-r from-teal-800 via-emerald-700 to-cyan-800 p-6 text-white shadow-xl shadow-teal-950/10 dark:from-[#124d47] dark:via-[#176b61] dark:to-[#155477] sm:p-9">
          <div className="absolute -right-8 -top-24 h-64 w-64 rounded-full border-[36px] border-white/10" />
          <p className="text-xs font-bold uppercase tracking-[.18em] text-teal-100">Your learning space</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">A little progress, every day.</h1>
          <p className="mt-2 max-w-xl text-white/85">
            Welcome back, {user?.name || "Learner"}. Pick up where curiosity takes you.
          </p>
        </div>

        <section className="mb-8 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-slate-800 sm:p-8">
          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[.16em] text-teal-700 dark:text-teal-300">A fresh idea awaits</p>
              <h2 className="mt-1 text-2xl font-black tracking-tight text-gray-900 dark:text-white">{isRandomMode ? "Surprise me" : "Picked for you"}</h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-slate-400">{isRandomMode ? "A random mix from across the library." : interestIds.length ? "A hand-picked mix from your favorite topics." : "Choose interests to tune these picks to you."}</p>
            </div>
            <Link href="/profile" className="text-sm font-bold text-teal-700 hover:text-teal-800 dark:text-teal-300 dark:hover:text-teal-200">Tune my feed →</Link>
          </div>
          {featuredLessons.length ? <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">{featuredLessons.map((lesson) => <LessonCard key={lesson.id} id={lesson.id} title={lesson.title} description={lesson.description} estimatedMinutes={lesson.estimatedMinutes} categoryName={lesson.categoryName} categoryColor={lesson.categoryColor} visualSvg={lesson.contents.find((item) => item.type === "visual")?.content ?? null} source={lesson.contents.find((item) => item.type === "source")?.content ?? null} />)}</div> : <p className="rounded-2xl bg-teal-50 p-5 text-sm text-teal-900 dark:bg-teal-300/10 dark:text-teal-100">There are no lessons to recommend yet. Check back after new lessons are added.</p>}
        </section>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:bg-slate-800">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Total Lessons</p>
                <p className="text-2xl font-bold text-gray-900">{totalLessons}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-cyan-100 flex items-center justify-center text-cyan-700 dark:bg-cyan-300/15 dark:text-cyan-200">
                <span className="text-xl">📚</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:bg-slate-800">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Completed</p>
                <p className="text-2xl font-bold text-gray-900">{completedLessons}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-green-100 flex items-center justify-center text-green-600">
                <span className="text-xl">✅</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:bg-slate-800">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Progress</p>
                <p className="text-2xl font-bold text-gray-900">{progressPercent}%</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center text-amber-700 dark:bg-amber-300/15 dark:text-amber-200">
                <span className="text-xl">🎯</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mb-8 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm dark:bg-slate-800 sm:p-8">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Lessons</h2>
          {categories.some((c) => c.lessons.length > 0) ? (
            <div className="space-y-10">
              {categories
                .filter((c) => c.lessons.length > 0)
                .map((c) => (
                  <section key={c.id}>
                    <span
                      className="inline-block rounded-full px-3 py-1 text-sm font-bold text-white mb-4 shadow-sm"
                      style={{ backgroundColor: c.color }}
                    >
                      {c.name}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                      {c.lessons.map((l) => (
                        <LessonCard
                          key={l.id}
                          id={l.id}
                          title={l.title}
                          description={l.description}
                          estimatedMinutes={l.estimatedMinutes}
                          categoryName={c.name}
                          categoryColor={c.color}
                          visualSvg={l.contents.find((item) => item.type === "visual")?.content ?? null}
                          source={l.contents.find((item) => item.type === "source")?.content ?? null}
                        />
                      ))}
                    </div>
                  </section>
                ))}
            </div>

          ) : (
            <p className="text-gray-500 text-center py-8">
              No lessons yet. An admin can add content from the Admin page.
            </p>
          )}
        </div>

        <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm dark:bg-slate-800 sm:p-8">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Recent Activity</h2>
          {user?.progress.length ? (
            <div className="space-y-4">
              {user.progress.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-3 border-b border-gray-50 last:border-0">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-teal-100 flex items-center justify-center text-teal-700 dark:bg-teal-300/15 dark:text-teal-200">
                      <span className="text-sm">📖</span>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{p.lesson.title}</p>
                      <p className="text-xs text-gray-500">
                        {p.completed ? "Completed" : "In progress"}
                      </p>
                    </div>
                  </div>
                  <span className={cn(
                    "text-xs font-medium px-2 py-1 rounded-full",
                    p.completed
                      ? "bg-green-100 text-green-700"
                      : "bg-teal-100 text-teal-800 dark:bg-teal-300/15 dark:text-teal-200"
                  )}>
                    {p.completed ? "Done" : "Continue"}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-8">
              No recent activity. Start exploring lessons!
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
