import Link from "next/link";
import { ArrowRight, BookOpen, Brain, Check, Clock3, Layers3, LogIn, Sparkles, Target } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import MindVaultBrand from "@/components/MindVaultBrand";

const features = [
  { icon: Clock3, title: "Made for real life", description: "Focused lessons take just a few minutes, so curiosity fits into any kind of day." },
  { icon: Layers3, title: "Ideas that stick", description: "Clear visuals and thoughtful explanations turn big topics into memorable moments." },
  { icon: Target, title: "Progress you can feel", description: "Quick knowledge checks help you see what you’ve learned and what to explore next." },
  { icon: Brain, title: "Your own learning space", description: "Build a personal library of useful ideas and return whenever you need a refresher." },
];

export default function HomePage() {
  return (
    <main className="min-h-screen overflow-hidden bg-gradient-to-b from-emerald-50 via-[#f7f7f2] to-amber-50 dark:from-[#122d2a] dark:via-[#101a1a] dark:to-[#211e38]">
      <nav className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/80 backdrop-blur-xl dark:border-white/10 dark:bg-[#172625]/80">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-3" aria-label="MindVault home">
            <MindVaultBrand />
          </Link>
          <div className="flex shrink-0 items-center gap-3 whitespace-nowrap sm:gap-6">
            <Link href="#features" className="hidden h-10 items-center gap-2 rounded-xl border border-gray-200 bg-white/70 px-3.5 text-sm font-semibold text-gray-600 shadow-sm transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-teal-300/30 dark:hover:bg-teal-300/10 dark:hover:text-teal-200 sm:inline-flex"><Sparkles className="h-4 w-4" aria-hidden="true" />Why MindVault</Link>
            <Link href="/login" aria-label="Log in" className="inline-flex h-10 items-center gap-2 rounded-xl border border-gray-200 bg-white/70 px-3.5 text-sm font-semibold text-gray-600 shadow-sm transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-teal-300/30 dark:hover:bg-teal-300/10 dark:hover:text-teal-200"><LogIn className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Log in</span></Link>
            <Link href="/register" className="inline-flex h-10 items-center gap-2 rounded-xl bg-slate-900 px-3.5 text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-teal-800 dark:bg-teal-300 dark:text-slate-950 dark:hover:bg-teal-200"><ArrowRight className="h-4 w-4" aria-hidden="true" />Get started</Link>
            <ThemeToggle />
          </div>
        </div>
      </nav>

      <section className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[1.05fr_.95fr] lg:gap-8 lg:py-28">
        <div className="relative z-10">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-teal-200 bg-white/70 px-4 py-2 text-xs font-bold uppercase tracking-[.13em] text-teal-800 shadow-sm dark:border-teal-300/20 dark:bg-teal-300/10 dark:text-teal-200">
            <Sparkles className="h-4 w-4" /> A little learning goes a long way
          </div>
          <h1 className="max-w-2xl text-5xl font-black leading-[1.04] tracking-[-.045em] text-slate-950 dark:text-white sm:text-6xl lg:text-7xl">
            Make room for <span className="bg-gradient-to-r from-teal-700 via-emerald-600 to-cyan-600 bg-clip-text text-transparent dark:from-teal-200 dark:via-emerald-300 dark:to-cyan-300">a brighter</span> idea.
          </h1>
          <p className="mt-7 max-w-xl text-lg leading-8 text-slate-600 dark:text-slate-300 sm:text-xl">Explore curious topics, learn in small satisfying steps, and keep the ideas that matter close at hand.</p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link href="/api/guest-sample" className="inline-flex items-center justify-center gap-2 rounded-2xl bg-amber-300 px-6 py-4 font-bold text-amber-950 shadow-xl shadow-amber-900/15 transition hover:-translate-y-0.5 hover:bg-amber-200 dark:bg-amber-300 dark:text-slate-950 dark:shadow-amber-950/30 dark:hover:bg-amber-200">Try 10 random lessons <BookOpen className="h-5 w-5" /></Link>
            <Link href="/register" className="inline-flex items-center justify-center gap-2 rounded-2xl bg-teal-700 px-6 py-4 font-bold text-white shadow-xl shadow-teal-900/15 transition hover:-translate-y-0.5 hover:bg-teal-800 dark:bg-teal-300 dark:text-slate-950 dark:shadow-teal-950/30 dark:hover:bg-teal-200">Start learning <ArrowRight className="h-5 w-5" /></Link>
            <Link href="#features" className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white/70 px-6 py-4 font-bold text-slate-700 transition hover:border-teal-300 hover:bg-white dark:border-white/15 dark:bg-white/5 dark:text-slate-100 dark:hover:bg-white/10">Explore the experience</Link>
          </div>
          <div className="mt-9 flex items-center gap-3 text-sm text-slate-500 dark:text-slate-400"><div className="flex -space-x-2"><span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#f7f7f2] bg-amber-200 text-sm dark:border-[#101a1a]">✦</span><span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#f7f7f2] bg-cyan-200 text-sm dark:border-[#101a1a]">◉</span><span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#f7f7f2] bg-violet-200 text-sm dark:border-[#101a1a]">✳</span></div><span>For curious minds, at your own pace</span></div>
        </div>

        <div className="relative mx-auto w-full max-w-[570px] lg:ml-auto">
          <div className="absolute -left-10 top-8 h-40 w-40 rounded-full bg-amber-300/50 blur-3xl dark:bg-amber-400/15" />
          <div className="absolute -right-8 bottom-0 h-56 w-56 rounded-full bg-cyan-300/50 blur-3xl dark:bg-cyan-400/15" />
          <div className="relative rounded-[2rem] border border-white/80 bg-white/75 p-4 shadow-[0_30px_90px_-30px_rgba(13,80,72,.3)] backdrop-blur-xl dark:border-white/10 dark:bg-[#1b302e]/90 dark:shadow-[0_30px_90px_-30px_rgba(0,0,0,.65)] sm:p-6">
            <div className="flex items-center justify-between px-2 pb-5"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-teal-700 dark:text-teal-300">Your next small win</p><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">A fresh idea is waiting</p></div><span className="rounded-full bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-800 dark:bg-amber-300/15 dark:text-amber-200">✦ 5 min</span></div>
            <div className="relative overflow-hidden rounded-[1.5rem] bg-gradient-to-br from-teal-700 via-emerald-600 to-cyan-700 p-6 text-white sm:p-8">
              <div className="absolute -right-8 -top-10 h-48 w-48 rounded-full border-[28px] border-white/10" /><div className="absolute -right-1 top-5 h-28 w-28 rounded-full border border-white/20" />
              <div className="relative"><span className="inline-flex rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-[.15em]">The science of focus</span><div className="my-8 flex items-center justify-center"><div className="flex h-36 w-36 items-center justify-center rounded-full border border-white/20 bg-white/10 shadow-inner backdrop-blur"><div className="flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-amber-200 to-orange-300 text-5xl shadow-lg">🧠</div></div></div><h2 className="max-w-xs text-2xl font-extrabold leading-tight sm:text-3xl">Train your attention, one moment at a time.</h2><p className="mt-3 max-w-sm text-sm leading-6 text-white/80">Discover how small shifts can make deep focus feel more natural.</p></div>
              <div className="relative mt-7 flex items-center justify-between border-t border-white/20 pt-4 text-sm"><span className="text-white/80">Lesson 01 · Mind &amp; habits</span><span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-teal-800"><ArrowRight className="h-5 w-5" /></span></div>
            </div>
            <div className="grid grid-cols-3 gap-3 pt-4"><div className="rounded-2xl bg-emerald-50 p-3 dark:bg-emerald-300/10"><p className="text-lg font-black text-emerald-800 dark:text-emerald-200">02:18</p><p className="text-[11px] font-semibold text-emerald-800/70 dark:text-emerald-100/70">time well spent</p></div><div className="rounded-2xl bg-violet-50 p-3 dark:bg-violet-300/10"><p className="text-lg font-black text-violet-800 dark:text-violet-200">01 / 04</p><p className="text-[11px] font-semibold text-violet-800/70 dark:text-violet-100/70">ideas explored</p></div><div className="rounded-2xl bg-amber-50 p-3 dark:bg-amber-300/10"><p className="text-lg font-black text-amber-800 dark:text-amber-200">+1 ✦</p><p className="text-[11px] font-semibold text-amber-800/70 dark:text-amber-100/70">curiosity point</p></div></div>
          </div>
          <div className="absolute -bottom-24 -left-6 hidden items-center gap-3 rounded-2xl border border-white/80 bg-white px-4 py-3 shadow-xl dark:border-white/10 dark:bg-[#203331] sm:flex"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-300/15 dark:text-emerald-200"><Check className="h-5 w-5" /></span><div><p className="text-sm font-bold text-slate-900 dark:text-white">One idea at a time</p><p className="text-xs text-slate-500 dark:text-slate-400">Small steps add up</p></div></div>
        </div>
      </section>

      <section id="features" className="border-y border-slate-200/80 bg-white/60 py-20 dark:border-white/10 dark:bg-[#172625]/65 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8"><div className="mb-12 max-w-2xl"><p className="mb-3 text-xs font-extrabold uppercase tracking-[.18em] text-teal-700 dark:text-teal-300">A better way to stay curious</p><h2 className="text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-4xl">Big subjects. <span className="text-teal-700 dark:text-teal-300">Small, clear steps.</span></h2><p className="mt-4 text-slate-600 dark:text-slate-300">A calm, colorful space to turn spare moments into something you’ll remember.</p></div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{features.map(({ icon: Icon, title, description }, index) => <article key={title} className="group rounded-3xl border border-slate-200/80 bg-white p-6 transition duration-300 hover:-translate-y-1 hover:border-teal-300 hover:shadow-xl hover:shadow-teal-900/5 dark:border-white/10 dark:bg-[#1b302e] dark:hover:border-teal-300/40 dark:hover:shadow-black/20"><div className={`mb-6 flex h-12 w-12 items-center justify-center rounded-2xl ${["bg-emerald-100 text-emerald-700 dark:bg-emerald-300/15 dark:text-emerald-200", "bg-violet-100 text-violet-700 dark:bg-violet-300/15 dark:text-violet-200", "bg-amber-100 text-amber-700 dark:bg-amber-300/15 dark:text-amber-200", "bg-cyan-100 text-cyan-700 dark:bg-cyan-300/15 dark:text-cyan-200"][index]}`}><Icon className="h-5 w-5" /></div><h3 className="text-lg font-extrabold text-slate-900 dark:text-white">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{description}</p></article>)}</div>
        </div>
      </section>

      <section className="px-5 py-20 sm:px-8 sm:py-24"><div className="relative mx-auto max-w-5xl overflow-hidden rounded-[2rem] bg-gradient-to-r from-teal-800 via-emerald-700 to-cyan-800 px-6 py-12 text-center text-white shadow-2xl shadow-teal-950/20 dark:from-[#124d47] dark:via-[#176b61] dark:to-[#155477] sm:px-12 sm:py-16"><div className="absolute -left-20 -top-28 h-72 w-72 rounded-full border-[45px] border-white/5"/><div className="absolute -bottom-40 -right-16 h-96 w-96 rounded-full border-[55px] border-white/5"/><div className="relative"><BookOpen className="mx-auto mb-5 h-8 w-8 text-teal-100"/><h2 className="text-3xl font-black tracking-tight sm:text-4xl">Curiosity looks good on you.</h2><p className="mx-auto mt-4 max-w-xl text-teal-50/85">Pick a topic, take five minutes, and leave with a new idea to carry into your day.</p><Link href="/register" className="mt-8 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 font-extrabold text-teal-900 shadow-lg transition hover:-translate-y-0.5 hover:bg-teal-50">Create your free account <ArrowRight className="h-4 w-4"/></Link></div></div></section>
      <footer className="border-t border-slate-200/80 py-7 dark:border-white/10"><div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-5 text-sm text-slate-500 dark:text-slate-400 sm:flex-row sm:px-8"><span className="font-bold text-slate-700 dark:text-slate-200">MindVault · Keep good ideas close.</span><span>Made for lifelong curiosity.</span></div></footer>
    </main>
  );
}
