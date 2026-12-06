import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import prisma from "@/lib/prisma";
import ThemeToggle from "@/components/ThemeToggle";
import MindVaultBrand from "@/components/MindVaultBrand";
import { Activity, ArrowRight, BookOpen, Bookmark, Route, ShieldCheck, Sparkles, User } from "lucide-react";

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const [user, totalLessons, completedLessons, totalPaths] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      include: { progress: { include: { lesson: true }, orderBy: { createdAt: "desc" }, take: 10 } },
    }),
    prisma.lesson.count({ where: { isPublished: true } }),
    prisma.progress.count({ where: { userId: session.user.id, completed: true } }),
    prisma.category.count({ where: { lessons: { some: { isPublished: true } } } }),
  ]);
  const continueItem = user?.progress.find((item) => !item.completed) ?? user?.progress[0] ?? null;
  const progressPercent = totalLessons ? Math.round((completedLessons / totalLessons) * 100) : 0;
  const isAdmin = session.user.role === "ADMIN";

  const areas = [
    { href: "/learn", title: "Explore lessons", detail: "Browse your personal feed and the full lesson library.", count: `${totalLessons} lessons`, icon: BookOpen, style: "teal" },
    { href: "/paths", title: "Learning paths", detail: "Follow a topic in order and track how far you’ve come.", count: `${totalPaths} topics`, icon: Route, style: "violet" },
    { href: "/saved", title: "Saved lessons", detail: "Return to ideas you bookmarked while reading.", count: "Your personal shelf", icon: Bookmark, style: "amber" },
    { href: "/activity", title: "My activity", detail: "See completed lessons and pick up where you left off.", count: `${completedLessons} completed · ${progressPercent}%`, icon: Activity, style: "cyan" },
    ...(!isAdmin ? [{ href: "/course-request", title: "Suggest a course", detail: "Request a course on a topic you want to learn.", count: "Up to two requests every 24 hours", icon: Sparkles, style: "violet" }] : []),
  ];

  return (
    <main className="min-h-screen bg-[#f5f7f2] dark:bg-[#101a1a]">
      <nav className="sticky top-0 z-20 border-b border-gray-200 bg-white/85 backdrop-blur-xl dark:border-white/10 dark:bg-[#172625]/90">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link href="/dashboard" className="flex min-w-0 items-center gap-2" aria-label="MindVault home"><MindVaultBrand /></Link>
          <div className="flex shrink-0 items-center gap-2 sm:gap-4"><ThemeToggle />{isAdmin && <Link href="/admin" aria-label="Admin" className="inline-flex h-10 items-center gap-2 rounded-xl border border-gray-200 bg-white/70 px-3.5 text-sm font-semibold text-teal-700 shadow-sm transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800 dark:border-white/10 dark:bg-white/5 dark:text-teal-300 dark:hover:border-teal-300/30 dark:hover:bg-teal-300/10 dark:hover:text-teal-200"><ShieldCheck className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Admin</span></Link>}<Link href="/profile" aria-label="Profile" className="inline-flex h-10 items-center gap-2 rounded-xl border border-gray-200 bg-white/70 px-3.5 text-sm font-semibold text-gray-600 shadow-sm transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-teal-300/30 dark:hover:bg-teal-300/10 dark:hover:text-teal-200"><User className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Profile</span></Link></div>
        </div>
      </nav>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <section className="relative mb-8 overflow-hidden rounded-[2rem] bg-gradient-to-br from-teal-800 via-emerald-700 to-cyan-800 p-7 text-white shadow-xl dark:from-[#124d47] dark:via-[#176b61] dark:to-[#155477] sm:p-10">
          <div className="absolute -right-10 -top-20 h-64 w-64 rounded-full border-[35px] border-white/10" />
          <div className="relative"><p className="text-xs font-extrabold uppercase tracking-[.18em] text-teal-100">Your learning space</p><h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">What would you like to explore?</h1><p className="mt-2 max-w-xl text-sm text-white/80">Welcome back, {user?.name || "Learner"}. Choose a space and keep good ideas close.</p></div>
        </section>

        {continueItem && <Link href={`/lessons/${continueItem.lessonId}`} className="mb-8 flex flex-col justify-between gap-4 rounded-2xl border border-teal-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-teal-300/15 dark:bg-slate-800 sm:flex-row sm:items-center sm:p-6">
          <div className="flex items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-800 dark:bg-teal-300/15 dark:text-teal-200"><Sparkles className="h-5 w-5" /></span><div><p className="text-xs font-extrabold uppercase tracking-wide text-teal-700 dark:text-teal-300">Pick up where you left off</p><h2 className="mt-1 font-bold text-gray-900 dark:text-white">{continueItem.lesson.title}</h2><p className="mt-1 text-sm text-gray-500 dark:text-slate-400">{continueItem.completed ? "Revisit a recent idea" : "Continue your lesson"}</p></div></div>
          <span className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white dark:bg-teal-300 dark:text-slate-950">Continue <ArrowRight className="h-4 w-4" /></span>
        </Link>}

        <div className="mb-4"><h2 className="text-lg font-bold text-gray-900 dark:text-white">Your spaces</h2><p className="mt-1 text-sm text-gray-500 dark:text-slate-400">Choose what you’d like to do.</p></div>
        <div className="grid gap-4 sm:grid-cols-2">
          {areas.map((area) => {
            const Icon = area.icon;
            const tone = area.style === "teal" ? "bg-teal-100 text-teal-800 dark:bg-teal-300/15 dark:text-teal-200" : area.style === "violet" ? "bg-violet-100 text-violet-800 dark:bg-violet-300/15 dark:text-violet-200" : area.style === "amber" ? "bg-amber-100 text-amber-800 dark:bg-amber-300/15 dark:text-amber-200" : "bg-cyan-100 text-cyan-800 dark:bg-cyan-300/15 dark:text-cyan-200";
            return <Link key={area.href} href={area.href} className="group flex min-h-40 items-start gap-4 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:border-teal-200 hover:shadow-lg dark:border-white/10 dark:bg-slate-800 dark:hover:border-teal-300/30 sm:p-6">
              <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${tone}`}><Icon className="h-6 w-6" /></span>
              <span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><span className="font-extrabold text-gray-900 dark:text-white">{area.title}</span><ArrowRight className="h-4 w-4 shrink-0 text-gray-400 transition group-hover:translate-x-1 group-hover:text-teal-700 dark:text-slate-500 dark:group-hover:text-teal-300" /></span><span className="mt-1 block text-sm leading-5 text-gray-600 dark:text-slate-300">{area.detail}</span><span className="mt-3 block text-xs font-bold text-gray-500 dark:text-slate-400">{area.count}</span></span>
            </Link>;
          })}
        </div>
      </div>
    </main>
  );
}
