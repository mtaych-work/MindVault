import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export default async function AdminPage() {
  const session = await getServerSession(authOptions);

  if (!session || session.user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  const sections = [
    {
      href: "/admin/content",
      title: "Content",
      description: "Create, edit, and delete categories and lessons.",
      icon: "📚",
    },
    {
      href: "/admin/llm-config",
      title: "LLM Configuration",
      description: "Set the provider, endpoint, model, and API key used for content generation.",
      icon: "🤖",
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <Link href="/dashboard" className="flex items-center gap-2">
              <span className="text-2xl">🧠</span>
              <span className="font-bold text-xl text-gray-900">MindVault</span>
            </Link>
            <Link href="/dashboard" className="text-sm font-medium text-slate-600 hover:text-indigo-600 transition">
              Back to dashboard
            </Link>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="text-3xl font-bold text-gray-900">Admin</h1>
        <p className="text-gray-600 mt-1 mb-8">Manage content and AI settings</p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {sections.map((s) => (
            <Link
              key={s.href}
              href={s.href}
              className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:border-indigo-300 transition-colors"
            >
              <div className="text-3xl mb-3">{s.icon}</div>
              <h2 className="text-lg font-semibold text-gray-900">{s.title}</h2>
              <p className="text-sm text-gray-600 mt-1">{s.description}</p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
