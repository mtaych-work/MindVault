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

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: {
      progress: {
        include: { lesson: true },
        orderBy: { createdAt: "desc" },
        take: 5,
      },
    },
  });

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
          contents: { where: { type: "visual" }, select: { content: true }, take: 1 },
        },
      },
    },
  });
  const totalLessons = categories.reduce((sum, c) => sum + c.lessons.length, 0);
  const completedLessons = user?.progress.filter((p) => p.completed).length || 0;
  const progressPercent =
    totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
  const isAdmin = session.user.role === "ADMIN";

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-2">
              <span className="text-2xl">🧠</span>
              <span className="font-bold text-xl text-gray-900">MindVault</span>
            </div>
            <div className="flex items-center gap-4">
              <ThemeToggle />
              {isAdmin && (
                <Link href="/admin" className="text-sm font-medium text-indigo-600 hover:text-indigo-700 transition">
                  Admin
                </Link>
              )}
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
        <div className="mb-8 rounded-3xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 p-6 sm:p-8 text-white shadow-lg">
          <h1 className="text-3xl font-extrabold tracking-tight">Dashboard</h1>
          <p className="text-white/90 mt-1">
            Learn something new in minutes. Continue your microlearning journey.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Total Lessons</p>
                <p className="text-2xl font-bold text-gray-900">{totalLessons}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-indigo-100 flex items-center justify-center text-indigo-600">
                <span className="text-xl">📚</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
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

          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Progress</p>
                <p className="text-2xl font-bold text-gray-900">{progressPercent}%</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center text-purple-600">
                <span className="text-xl">🎯</span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-8">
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
                          visualSvg={l.contents[0]?.content ?? null}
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

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Recent Activity</h2>
          {user?.progress.length ? (
            <div className="space-y-4">
              {user.progress.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-3 border-b border-gray-50 last:border-0">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600">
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
                      : "bg-indigo-100 text-indigo-700"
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