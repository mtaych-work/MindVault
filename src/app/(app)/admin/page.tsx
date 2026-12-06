import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { ArrowLeft, BookOpen, Bot, Sparkles, Users } from "lucide-react";
import MindVaultBrand from "@/components/MindVaultBrand";

export default async function AdminPage() {
  const session = await getServerSession(authOptions);

  if (!session || session.user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  const sections = [
    {
      href: "/admin/content",
      title: "Content Management",
      description: "Edit categories and manage published lessons in the library.",
      icon: BookOpen,
      color: "bg-cyan-100 text-cyan-800 dark:bg-cyan-300/15 dark:text-cyan-200",
    },
    {
      href: "/admin/generation",
      title: "Content Generation",
      description: "Generate courses, review drafts, and approve lessons before publishing.",
      icon: Sparkles,
      color: "bg-violet-100 text-violet-800 dark:bg-violet-300/15 dark:text-violet-200",
    },
    {
      href: "/admin/users",
      title: "User Management",
      description: "Create accounts, edit user details, change passwords, and manage roles.",
      icon: Users,
      color: "bg-emerald-100 text-emerald-800 dark:bg-emerald-300/15 dark:text-emerald-200",
    },
    {
      href: "/admin/llm-config",
      title: "LLM Configuration",
      description: "Set the provider, endpoint, model, and API key used for content generation.",
      icon: Bot,
      color: "bg-amber-100 text-amber-800 dark:bg-amber-300/15 dark:text-amber-200",
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#101a1a]">
      <nav className="bg-white border-b border-gray-200 dark:bg-[#172625] dark:border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between gap-3 h-16 items-center">
            <Link href="/dashboard" aria-label="MindVault home" className="flex min-w-0 items-center gap-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"><MindVaultBrand /></Link>
            <Link href="/dashboard" aria-label="Back to dashboard" className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-gray-200 bg-white/70 px-3.5 text-sm font-semibold text-gray-600 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-indigo-300/30 dark:hover:bg-indigo-300/10 dark:hover:text-indigo-200">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Back to dashboard</span>
            </Link>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Admin</h1>
        <p className="text-gray-600 mt-1 mb-8 dark:text-slate-300">Manage the learning library, publishing workflow, and accounts.</p>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {sections.map((s) => (
            <Link
              key={s.href}
              href={s.href}
              className="group rounded-3xl border border-gray-100 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:border-teal-300 hover:shadow-lg dark:border-white/10 dark:bg-slate-800 dark:hover:border-teal-300/30"
            >
              <div className={`mb-4 flex h-12 w-12 items-center justify-center rounded-2xl ${s.color}`}><s.icon className="h-6 w-6" /></div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{s.title}</h2>
              <p className="text-sm text-gray-600 mt-1">{s.description}</p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
