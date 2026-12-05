"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Check, Dice5, Sparkles, UserRound } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";

type Category = { id: string; name: string; color: string; _count: { lessons: number } };
type Profile = { name: string | null; email: string; interests: string[]; recommendationMode: "INTERESTS" | "RANDOM" };

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [interests, setInterests] = useState<string[]>([]);
  const [mode, setMode] = useState<"INTERESTS" | "RANDOM">("INTERESTS");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/profile")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load profile");
        setProfile(data.profile);
        setCategories(data.categories ?? []);
        setInterests(data.profile?.interests ?? []);
        setMode(data.profile?.recommendationMode === "RANDOM" ? "RANDOM" : "INTERESTS");
      })
      .catch((error) => setMessage(error instanceof Error ? error.message : "Could not load profile"))
      .finally(() => setLoading(false));
  }, []);

  function toggleInterest(id: string) {
    setInterests((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  async function savePreferences() {
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interests, recommendationMode: mode }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save preferences");
      setInterests(data.profile.interests);
      setMode(data.profile.recommendationMode);
      setMessage("Your learning feed is updated.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save preferences");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f5f7f2] dark:bg-[#101a1a]">
      <header className="sticky top-0 z-20 border-b border-gray-200 bg-white/85 backdrop-blur-xl dark:border-white/10 dark:bg-[#172625]/90">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm font-semibold text-gray-600 transition hover:text-teal-700 dark:text-slate-300 dark:hover:text-teal-300"><ArrowLeft className="h-4 w-4" /> Dashboard</Link>
          <div className="flex items-center gap-3"><span className="font-extrabold text-gray-900 dark:text-white">Your profile</span><ThemeToggle /></div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <section className="relative mb-8 overflow-hidden rounded-[2rem] bg-gradient-to-br from-teal-800 via-emerald-700 to-cyan-800 p-7 text-white shadow-xl dark:from-[#124d47] dark:via-[#176b61] dark:to-[#155477] sm:p-10">
          <div className="absolute -right-10 -top-20 h-64 w-64 rounded-full border-[35px] border-white/10" />
          <div className="relative flex items-center gap-5">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25"><UserRound className="h-8 w-8" /></div>
            <div><p className="text-xs font-bold uppercase tracking-[.18em] text-teal-100">Your learning identity</p><h1 className="mt-1 text-3xl font-black tracking-tight">{profile?.name || "Curious learner"}</h1><p className="mt-1 text-sm text-white/75">{profile?.email}</p></div>
          </div>
        </section>

        <section className="rounded-[2rem] border border-gray-100 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-slate-800 sm:p-9">
          <div className="mb-7"><p className="mb-2 inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[.16em] text-teal-700 dark:text-teal-300"><Sparkles className="h-4 w-4" /> Shape your feed</p><h2 className="text-2xl font-black tracking-tight text-gray-900 dark:text-white">What are you curious about?</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-gray-600 dark:text-slate-300">Choose topics to get more lessons you care about, or switch to surprise me for a fresh random pick each time.</p></div>

          {loading ? <p className="py-12 text-center text-sm text-gray-500">Loading your profile…</p> : (
            <>
              <div className="mb-7 grid gap-3 sm:grid-cols-2">
                <button type="button" onClick={() => setMode("INTERESTS")} className={`rounded-2xl border p-4 text-left transition ${mode === "INTERESTS" ? "border-teal-500 bg-teal-50 ring-2 ring-teal-500/15 dark:border-teal-300/50 dark:bg-teal-300/10" : "border-gray-200 hover:border-teal-300 dark:border-white/10 dark:hover:border-teal-300/30"}`}>
                  <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-300/15 dark:text-emerald-200"><Sparkles className="h-5 w-5" /></span><span className="block font-bold text-gray-900 dark:text-white">My interests</span><span className="mt-1 block text-sm text-gray-500 dark:text-slate-400">Prioritize lessons in topics I choose.</span>
                </button>
                <button type="button" onClick={() => setMode("RANDOM")} className={`rounded-2xl border p-4 text-left transition ${mode === "RANDOM" ? "border-violet-500 bg-violet-50 ring-2 ring-violet-500/15 dark:border-violet-300/50 dark:bg-violet-300/10" : "border-gray-200 hover:border-violet-300 dark:border-white/10 dark:hover:border-violet-300/30"}`}>
                  <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-300/15 dark:text-violet-200"><Dice5 className="h-5 w-5" /></span><span className="block font-bold text-gray-900 dark:text-white">Surprise me</span><span className="mt-1 block text-sm text-gray-500 dark:text-slate-400">Mix in a random lesson from the library.</span>
                </button>
              </div>

              <div className={mode === "RANDOM" ? "opacity-55" : ""}>
                <div className="mb-3 flex items-center justify-between"><h3 className="font-bold text-gray-900 dark:text-white">Your topics</h3><span className="text-xs text-gray-500 dark:text-slate-400">{interests.length} selected</span></div>
                {categories.length ? <div className="flex flex-wrap gap-2.5">{categories.map((category) => {
                  const selected = interests.includes(category.id);
                  return <button key={category.id} type="button" disabled={mode === "RANDOM"} onClick={() => toggleInterest(category.id)} aria-pressed={selected} className={`inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed ${selected ? "border-transparent text-white shadow-sm" : "border-gray-200 bg-white text-gray-600 hover:border-teal-300 hover:text-teal-800 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:text-teal-200"}`} style={selected ? { backgroundColor: category.color } : undefined}>
                    {selected && <Check className="h-4 w-4" />}{category.name}<span className={selected ? "text-white/75" : "text-gray-400 dark:text-slate-500"}>{category._count.lessons}</span>
                  </button>;
                })}</div> : <p className="rounded-2xl bg-gray-50 p-5 text-sm text-gray-500 dark:bg-white/5 dark:text-slate-400">Topics will appear here as lessons are added.</p>}
                {mode === "INTERESTS" && interests.length === 0 && <p className="mt-3 text-xs text-amber-700 dark:text-amber-200">Select at least one topic, or choose Surprise me to explore the full library at random.</p>}
              </div>

              <div className="mt-8 flex flex-col-reverse items-center justify-between gap-4 border-t border-gray-100 pt-6 dark:border-white/10 sm:flex-row">
                <p className="min-h-5 text-sm text-teal-700 dark:text-teal-300" role="status" aria-live="polite">{message}</p>
                <button type="button" onClick={savePreferences} disabled={saving || loading || (mode === "INTERESTS" && interests.length === 0)} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 py-3 font-bold text-white shadow-md transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-teal-300 dark:text-slate-950 dark:hover:bg-teal-200 sm:w-auto">{saving ? "Saving…" : "Save preferences"}<Check className="h-4 w-4" /></button>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
