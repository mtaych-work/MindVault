import Link from "next/link";
import { Sparkles, BookOpen, Play, Users, ShieldCheck } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";

export default function HomePage() {
  const features = [
    {
      icon: Sparkles,
      title: "Bite-sized lessons",
      description: "Microlearning content designed to fit into your day — 2 to 5 minutes per lesson.",
    },
    {
      icon: BookOpen,
      title: "Vibrant & visual",
      description: "Colorful illustrations and diagrams make every concept intuitive and easy to grasp.",
    },
    {
      icon: Play,
      title: "Interactive quizzes",
      description: "Test your knowledge with quick quizzes and track your progress as you learn.",
    },
    {
      icon: ShieldCheck,
      title: "Secure & private",
      description: "Your data and AI assistant settings are encrypted and stored securely.",
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50 via-purple-50 to-slate-50">
      <nav className="bg-white/80 backdrop-blur border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold">
                M
              </div>
              <span className="font-bold text-xl text-slate-800 tracking-tight">MindVault</span>
            </div>
            <div className="hidden md:flex items-center gap-6">
              <Link href="/dashboard" className="text-sm font-medium text-slate-600 hover:text-indigo-600 transition">
                Get started
              </Link>
              <Link href="/login" className="text-sm font-medium text-slate-600 hover:text-indigo-600 transition">
                Log in
              </Link>
            </div>
            <ThemeToggle />
          </div>
        </div>
      </nav>

      <section className="relative overflow-hidden px-4 py-16 sm:py-24 lg:py-32">
        <div className="max-w-7xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/90 border border-slate-200 text-xs font-semibold text-indigo-600 mb-6">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
            </span>
            New microlearning content added weekly
          </div>
          <h1 className="text-5xl md:text-7xl font-bold text-slate-900 mb-6 tracking-tight leading-tight">
            Learn anything in minutes.<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600">
              Welcome to MindVault.
            </span>
          </h1>
          <p className="text-lg md:text-xl text-slate-600 mb-10 max-w-2xl mx-auto">
            Bite-sized, beautifully illustrated lessons for curious minds. Microlearning made vibrant, simple, and fun.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href="/login"
              className="px-8 py-4 rounded-xl bg-indigo-600 text-white font-semibold text-lg hover:bg-indigo-700 transition shadow-lg hover:shadow-xl transform hover:-translate-y-1"
            >
              Start learning
            </Link>
            <Link
              href="#features"
              className="px-8 py-4 rounded-xl border border-slate-200 bg-white text-slate-700 font-semibold text-lg hover:bg-slate-50 transition"
            >
              Explore features
            </Link>
          </div>
        </div>

        <div className="mt-16 relative">
          <div className="flex justify-center gap-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="w-12 h-12 rounded-full bg-white/60 backdrop-blur border border-slate-200 shadow-sm flex items-center justify-center">
                <span className="text-indigo-400 text-xl">{["🧠", "📚", "✨", "🎯", "🚀"][i - 1]}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="features" className="px-4 py-16 sm:py-24 bg-white/30">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-slate-900 mb-3">Everything you need to learn faster</h2>
            <p className="text-slate-600">Designed for microlearning, built for real life.</p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((f) => (
              <div key={f.title} className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition">
                <div className="w-12 h-12 rounded-xl bg-indigo-100 flex items-center justify-center text-indigo-600 mb-4">
                  <f.icon className="h-6 w-6" />
                </div>
                <h3 className="font-semibold text-slate-900 mb-2">{f.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{f.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 py-16">
        <div className="max-w-4xl mx-auto bg-gradient-to-br from-indigo-600 to-purple-700 rounded-2xl p-8 md:p-12 text-center text-white shadow-xl">
          <h2 className="text-3xl font-bold mb-4">Ready to start learning?</h2>
          <p className="text-indigo-100 mb-8">Join thousands of learners mastering new skills in minutes a day.</p>
          <Link
            href="/register"
            className="inline-flex items-center gap-2 px-8 py-3 rounded-xl bg-white text-indigo-600 font-semibold hover:bg-indigo-50 transition shadow-lg"
          >
            <Users className="h-5 w-5" /> Create your account
          </Link>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white/50 py-8">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row justify-between items-center gap-4 text-sm text-slate-500">
          <span>MindVault. Microlearning for everyone.</span>
          <span>Built with Next.js, Tailwind & Prisma.</span>
        </div>
      </footer>
    </div>
  );
}
