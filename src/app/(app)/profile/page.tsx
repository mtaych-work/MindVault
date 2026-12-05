"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, BookOpen, Check, Dice5, KeyRound, LockKeyhole, LoaderCircle, Send, Sparkles, UserRound } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { colorHex } from "@/lib/presentation";

type Category = { id: string; name: string; color: string; _count: { lessons: number } };
type Profile = { name: string | null; email: string; role: "USER" | "ADMIN"; interests: string[]; recommendationMode: "INTERESTS" | "RANDOM"; trialEndsAt: string | null };
type MySubmission = { id: string; categoryName: string; sourceSummary: string; lessonCount: number; status: "PENDING" | "APPROVED" | "REJECTED"; createdAt: string; reviewedAt: string | null };

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [interests, setInterests] = useState<string[]>([]);
  const [mode, setMode] = useState<"INTERESTS" | "RANDOM">("INTERESTS");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [brainBreaksEnabled, setBrainBreaksEnabled] = useState(true);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [submissionType, setSubmissionType] = useState<"book" | "idea" | "website">("book");
  const [submissionReference, setSubmissionReference] = useState("");
  const [submissionNotes, setSubmissionNotes] = useState("");
  const [submissionGoal, setSubmissionGoal] = useState("");
  const [submissionLessonCount, setSubmissionLessonCount] = useState(5);
  const [submittingCourse, setSubmittingCourse] = useState(false);
  const [submissionElapsed, setSubmissionElapsed] = useState(0);
  const [submissionMessage, setSubmissionMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [mySubmissions, setMySubmissions] = useState<MySubmission[]>([]);

  useEffect(() => {
    setBrainBreaksEnabled(window.localStorage.getItem("mindvault-brain-breaks") !== "disabled");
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
    void loadMySubmissions();
  }, []);

  useEffect(() => {
    if (!submittingCourse) return;
    const timer = setInterval(() => setSubmissionElapsed((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [submittingCourse]);

  async function loadMySubmissions() {
    try {
      const response = await fetch("/api/profile/submissions");
      const data = await response.json();
      if (response.ok) setMySubmissions(data.submissions ?? []);
    } catch { /* Keep profile usable if submission history is temporarily unavailable. */ }
  }

  async function submitCourseIdea(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmittingCourse(true);
    setSubmissionElapsed(0);
    setSubmissionMessage(null);
    try {
      const response = await fetch("/api/generate/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sources: [{ type: submissionType, reference: submissionReference, content: submissionNotes }],
          learningGoal: submissionGoal,
          lessonCount: submissionLessonCount,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not submit this course idea");
      setSubmissionMessage({ text: `“${data.courseTitle}” was reviewed by ${data.reviewModel} and sent to the admin for final review.`, error: false });
      setSubmissionReference("");
      setSubmissionNotes("");
      setSubmissionGoal("");
      await loadMySubmissions();
    } catch (error) {
      setSubmissionMessage({ text: error instanceof Error ? error.message : "Could not submit this course idea", error: true });
    } finally {
      setSubmittingCourse(false);
    }
  }

  function toggleBrainBreaks() {
    const enabled = !brainBreaksEnabled;
    setBrainBreaksEnabled(enabled);
    if (enabled) window.localStorage.removeItem("mindvault-brain-breaks");
    else window.localStorage.setItem("mindvault-brain-breaks", "disabled");
  }

  function toggleInterest(id: string) {
    setMessage("");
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
      setProfile((current) => current ? { ...current, interests: data.profile.interests, recommendationMode: data.profile.recommendationMode } : current);
      setMessage("Saved. These preferences will shape your learning feed.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save preferences");
    } finally {
      setSaving(false);
    }
  }

  async function changePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordMessage(null);
    if (newPassword !== confirmPassword) {
      setPasswordMessage({ text: "The new passwords do not match.", error: true });
      return;
    }
    setPasswordSaving(true);
    try {
      const response = await fetch("/api/profile/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update your password");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMessage({ text: data.message || "Password updated successfully.", error: false });
    } catch (error) {
      setPasswordMessage({ text: error instanceof Error ? error.message : "Could not update your password", error: true });
    } finally {
      setPasswordSaving(false);
    }
  }

  const isPreferencesDirty = Boolean(profile && (
    mode !== profile.recommendationMode ||
    [...interests].sort().join(",") !== [...profile.interests].sort().join(",")
  ));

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
            <div><p className="text-xs font-bold uppercase tracking-[.18em] text-teal-100">Your learning identity</p><h1 className="mt-1 text-3xl font-black tracking-tight">{profile?.name || "Curious learner"}</h1><p className="mt-1 text-sm text-white/75">{profile?.email}</p>{profile && <p className="mt-2 text-xs font-semibold text-teal-100">{profile.trialEndsAt ? `Trial access ends ${new Date(profile.trialEndsAt).toLocaleDateString()}` : "Unlimited access"}</p>}</div>
          </div>
        </section>

        {profile?.role === "USER" && <section className="mb-6 rounded-[2rem] border border-violet-100 bg-white p-6 shadow-sm dark:border-violet-300/15 dark:bg-slate-800 sm:p-8">
          <div className="mb-5 flex items-start gap-4"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-300/15 dark:text-violet-200"><BookOpen className="h-5 w-5" /></span><div><p className="text-xs font-extrabold uppercase tracking-[.15em] text-violet-700 dark:text-violet-300">Share what you want to learn</p><h2 className="mt-1 text-xl font-black text-gray-900 dark:text-white">Suggest a course</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-gray-600 dark:text-slate-300">The generation model will build a course and a second model will review it. An admin then decides whether to publish it. You can submit up to two ideas every 24 hours.</p></div></div>
          <form onSubmit={submitCourseIdea} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,0.55fr)_minmax(0,1.45fr)]">
              <label className="text-xs font-bold text-gray-500 dark:text-slate-400">Source type<select value={submissionType} onChange={(event) => setSubmissionType(event.target.value as "book" | "idea" | "website")} className="mt-1.5 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-3 text-sm font-medium text-gray-900 outline-none focus:border-violet-500 dark:border-white/10 dark:bg-white/5 dark:text-white"><option value="book">Book</option><option value="idea">Topic or idea</option><option value="website">Website URL</option></select></label>
              <label className="text-xs font-bold text-gray-500 dark:text-slate-400">{submissionType === "book" ? "Book title" : submissionType === "website" ? "Public HTTPS URL" : "Topic or idea"}<input required type={submissionType === "website" ? "url" : "text"} value={submissionReference} onChange={(event) => setSubmissionReference(event.target.value)} maxLength={500} placeholder={submissionType === "book" ? "e.g. The 7 Habits of Highly Effective People" : submissionType === "website" ? "https://example.com/article" : "e.g. Understanding compound growth"} className="mt-1.5 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-3 text-sm font-medium text-gray-900 outline-none focus:border-violet-500 dark:border-white/10 dark:bg-white/5 dark:text-white" /></label>
            </div>
            {submissionType !== "website" && <label className="block text-xs font-bold text-gray-500 dark:text-slate-400">Extra context <span className="font-normal">(optional)</span><textarea value={submissionNotes} onChange={(event) => setSubmissionNotes(event.target.value)} maxLength={20000} rows={3} placeholder={submissionType === "book" ? "Add notes or key points to guide the course." : "Add the angle, examples, or questions you want covered."} className="mt-1.5 w-full resize-y rounded-xl border border-gray-200 bg-gray-50 px-3 py-3 text-sm font-normal text-gray-900 outline-none focus:border-violet-500 dark:border-white/10 dark:bg-white/5 dark:text-white" /></label>}
            <div className="grid gap-3 sm:grid-cols-[1fr_1fr]">
              <label className="text-xs font-bold text-gray-500 dark:text-slate-400">What would you like to learn?<textarea value={submissionGoal} onChange={(event) => setSubmissionGoal(event.target.value)} maxLength={1000} rows={2} placeholder="Optional learning goal" className="mt-1.5 w-full resize-y rounded-xl border border-gray-200 bg-gray-50 px-3 py-3 text-sm font-normal text-gray-900 outline-none focus:border-violet-500 dark:border-white/10 dark:bg-white/5 dark:text-white" /></label>
              <label className="text-xs font-bold text-gray-500 dark:text-slate-400">Course size<select value={submissionLessonCount} onChange={(event) => setSubmissionLessonCount(Number(event.target.value))} className="mt-1.5 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-3 text-sm font-medium text-gray-900 outline-none focus:border-violet-500 dark:border-white/10 dark:bg-white/5 dark:text-white"><option value={3}>3 lessons · quick overview</option><option value={5}>5 lessons · balanced</option><option value={8}>8 lessons · broader coverage</option></select></label>
            </div>
            <div className="flex flex-col gap-3 border-t border-gray-100 pt-4 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between"><p className={`text-sm ${submissionMessage?.error ? "text-red-700 dark:text-red-300" : "text-emerald-700 dark:text-emerald-300"}`} role="status" aria-live="polite">{submissionMessage?.text ?? (submittingCourse ? `Generating and reviewing… ${submissionElapsed}s elapsed. Keep this page open.` : "Your course will remain private until an admin approves it.")}</p><button type="submit" disabled={submittingCourse} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-violet-300 dark:text-slate-950">{submittingCourse ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}{submittingCourse ? "Preparing submission…" : "Generate and submit"}</button></div>
          </form>
          {mySubmissions.length > 0 && <div className="mt-6 border-t border-gray-100 pt-5 dark:border-white/10"><h3 className="mb-3 text-sm font-bold text-gray-900 dark:text-white">Your submissions</h3><div className="space-y-2">{mySubmissions.map((item) => <div key={item.id} className="flex flex-col gap-2 rounded-xl bg-gray-50 px-4 py-3 dark:bg-white/[0.04] sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-bold text-gray-900 dark:text-white">{item.categoryName} <span className="font-normal text-gray-500">· {item.lessonCount} lessons</span></p><p className="mt-0.5 text-xs text-gray-500 dark:text-slate-400">{item.sourceSummary} · Submitted {new Date(item.createdAt).toLocaleDateString()}</p></div><span className={`w-fit rounded-full px-2.5 py-1 text-xs font-extrabold ${item.status === "PENDING" ? "bg-amber-100 text-amber-800 dark:bg-amber-300/10 dark:text-amber-200" : item.status === "APPROVED" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-300/10 dark:text-emerald-200" : "bg-rose-100 text-rose-800 dark:bg-rose-300/10 dark:text-rose-200"}`}>{item.status === "PENDING" ? "Awaiting admin review" : item.status === "APPROVED" ? "Approved" : "Not approved"}</span></div>)}</div></div>}
        </section>}

        <section className="rounded-[2rem] border border-gray-100 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-slate-800 sm:p-9">
          <div className="mb-7"><p className="mb-2 inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[.16em] text-teal-700 dark:text-teal-300"><Sparkles className="h-4 w-4" /> Shape your feed</p><h2 className="text-2xl font-black tracking-tight text-gray-900 dark:text-white">What are you curious about?</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-gray-600 dark:text-slate-300">Choose the topics that should guide your recommendations, or select Surprise me to explore the full lesson library at random.</p></div>

          {loading ? <p className="py-12 text-center text-sm text-gray-500">Loading your profile…</p> : (
            <>
              <div className="mb-4 grid gap-3 sm:grid-cols-2">
                <button type="button" aria-pressed={mode === "INTERESTS"} onClick={() => { setMode("INTERESTS"); setMessage(""); }} className={`rounded-2xl border-2 p-4 text-left transition ${mode === "INTERESTS" ? "border-teal-600 bg-teal-50 shadow-md ring-2 ring-teal-500/20 dark:border-teal-300 dark:bg-teal-300/10" : "border-gray-200 hover:border-teal-300 dark:border-white/10 dark:hover:border-teal-300/30"}`}>
                  <span className="mb-3 flex items-center justify-between"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-300/15 dark:text-emerald-200"><Sparkles className="h-5 w-5" /></span>{mode === "INTERESTS" && <span className="inline-flex items-center gap-1 rounded-full bg-teal-700 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-white dark:bg-teal-300 dark:text-slate-950"><Check className="h-3 w-3" />Selected</span>}</span><span className="block font-bold text-gray-900 dark:text-white">My interests</span><span className="mt-1 block text-sm text-gray-600 dark:text-slate-300">Prioritize lessons in the topics you select below.</span>
                </button>
                <button type="button" aria-pressed={mode === "RANDOM"} onClick={() => { setMode("RANDOM"); setMessage(""); }} className={`rounded-2xl border-2 p-4 text-left transition ${mode === "RANDOM" ? "border-violet-600 bg-violet-50 shadow-md ring-2 ring-violet-500/20 dark:border-violet-300 dark:bg-violet-300/10" : "border-gray-200 hover:border-violet-300 dark:border-white/10 dark:hover:border-violet-300/30"}`}>
                  <span className="mb-3 flex items-center justify-between"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-300/15 dark:text-violet-200"><Dice5 className="h-5 w-5" /></span>{mode === "RANDOM" && <span className="inline-flex items-center gap-1 rounded-full bg-violet-700 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-white dark:bg-violet-300 dark:text-slate-950"><Check className="h-3 w-3" />Selected</span>}</span><span className="block font-bold text-gray-900 dark:text-white">Surprise me</span><span className="mt-1 block text-sm text-gray-600 dark:text-slate-300">Explore lessons from any topic, chosen at random.</span>
                </button>
              </div>

              <div className={`mb-4 rounded-xl border px-4 py-3 text-sm ${mode === "INTERESTS" ? "border-teal-200 bg-teal-50 text-teal-900 dark:border-teal-300/20 dark:bg-teal-300/10 dark:text-teal-100" : "border-violet-200 bg-violet-50 text-violet-900 dark:border-violet-300/20 dark:bg-violet-300/10 dark:text-violet-100"}`} role="status">
                <strong>{isPreferencesDirty ? "Unsaved changes:" : "Saved feed rule:"}</strong>{" "}{mode === "INTERESTS" ? <>recommendations prioritize your selected topics{interests.length ? ` (${interests.length} selected)` : " (choose at least one below)"}.</> : <>recommendations can come from any topic. Your {interests.length} selected topic{interests.length === 1 ? "" : "s"} won&apos;t filter the feed.</>}{isPreferencesDirty && " Click Save feed preferences to apply this."}
              </div>

              <div className={mode === "RANDOM" ? "opacity-75" : ""}>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-bold text-gray-900 dark:text-white">Your topics</h3><p className="mt-0.5 text-xs text-gray-500 dark:text-slate-400">Filled color + check means selected. Click a topic to toggle it.</p></div><span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-bold text-gray-700 dark:bg-white/10 dark:text-slate-200">{interests.length} selected</span></div>
                {categories.length ? <div className="flex flex-wrap gap-2.5">{categories.map((category) => {
                  const selected = interests.includes(category.id);
                  const topicColor = colorHex(category.color);
                  return <button key={category.id} type="button" disabled={mode === "RANDOM"} onClick={() => toggleInterest(category.id)} aria-pressed={selected} aria-label={`${category.name}, ${selected ? "selected" : "not selected"}, ${category._count.lessons} lessons`} className={`inline-flex items-center gap-2 rounded-full border-2 px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed ${selected ? "border-teal-700 bg-teal-700 text-white shadow-md ring-2 ring-teal-600/30 ring-offset-2 ring-offset-white dark:border-teal-300 dark:bg-teal-300 dark:text-slate-950 dark:ring-teal-300/30 dark:ring-offset-slate-800" : "border-gray-300 bg-white text-gray-700 hover:border-teal-500 hover:bg-teal-50 dark:border-white/20 dark:bg-white/5 dark:text-slate-200 dark:hover:border-teal-300 dark:hover:bg-teal-300/10"}`}>
                    <span className={`flex h-4 w-4 items-center justify-center rounded-full ${selected ? "bg-white/20 dark:bg-slate-950/15" : "border-2 border-gray-400 dark:border-slate-500"}`}>{selected ? <Check className="h-3 w-3" /> : <span className="h-2 w-2 rounded-full" style={{ backgroundColor: topicColor }} />}</span>{category.name}<span className={`rounded-full px-1.5 text-[11px] ${selected ? "bg-black/10 text-white dark:bg-slate-950/10 dark:text-slate-950" : "bg-gray-100 text-gray-500 dark:bg-white/10 dark:text-slate-400"}`}>{category._count.lessons}</span>
                  </button>;
                })}</div> : <p className="rounded-2xl bg-gray-50 p-5 text-sm text-gray-500 dark:bg-white/5 dark:text-slate-400">Topics will appear here as lessons are added.</p>}
                {mode === "INTERESTS" && interests.length === 0 && <p className="mt-3 text-xs text-amber-700 dark:text-amber-200">Select at least one topic, or choose Surprise me to explore the full library at random.</p>}
              </div>

              <div className="mt-8 flex flex-col-reverse items-center justify-between gap-4 border-t border-gray-100 pt-6 dark:border-white/10 sm:flex-row">
                <p className="min-h-5 text-sm text-teal-700 dark:text-teal-300" role="status" aria-live="polite">{message}</p>
                <button type="button" onClick={savePreferences} disabled={saving || loading || !isPreferencesDirty || (mode === "INTERESTS" && interests.length === 0)} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 py-3 font-bold text-white shadow-md transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-teal-300 dark:text-slate-950 dark:hover:bg-teal-200 sm:w-auto">{saving ? "Saving…" : isPreferencesDirty ? "Save feed preferences" : "Preferences saved"}<Check className="h-4 w-4" /></button>
              </div>
            </>
          )}
        </section>

        <section className="mt-6 flex flex-col gap-5 rounded-[2rem] border border-violet-100 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-slate-800 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div className="flex items-start gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-300/15 dark:text-violet-200"><Sparkles className="h-5 w-5" /></span>
            <div><p className="text-xs font-extrabold uppercase tracking-[.15em] text-violet-700 dark:text-violet-300">Learning extras</p><h2 className="mt-1 text-xl font-black text-gray-900 dark:text-white">Quick Brain Breaks</h2><p className="mt-1 max-w-xl text-sm leading-6 text-gray-600 dark:text-slate-300">Occasional short challenges can appear after you finish a lesson. This preference is saved in this browser.</p></div>
          </div>
          <button type="button" role="switch" aria-checked={brainBreaksEnabled} onClick={toggleBrainBreaks} className={`inline-flex shrink-0 items-center gap-3 rounded-full border-2 px-4 py-2.5 text-sm font-bold transition ${brainBreaksEnabled ? "border-violet-700 bg-violet-700 text-white dark:border-violet-300 dark:bg-violet-300 dark:text-slate-950" : "border-gray-300 bg-gray-50 text-gray-700 dark:border-white/20 dark:bg-white/5 dark:text-slate-200"}`}>
            <span className={`relative h-5 w-9 rounded-full transition ${brainBreaksEnabled ? "bg-white/30 dark:bg-slate-950/20" : "bg-gray-300 dark:bg-white/20"}`}><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all dark:bg-slate-100 ${brainBreaksEnabled ? "left-[18px]" : "left-0.5"}`} /></span>
            {brainBreaksEnabled ? "On" : "Off"}
          </button>
        </section>

        <section className="mt-6 rounded-[2rem] border border-gray-100 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-slate-800 sm:p-9">
          <div className="mb-6 flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-300/15 dark:text-violet-200"><LockKeyhole className="h-5 w-5" /></span>
            <div><h2 className="text-xl font-black tracking-tight text-gray-900 dark:text-white">Change password</h2><p className="mt-1 text-sm text-gray-600 dark:text-slate-300">Enter your current password, then choose a new one.</p></div>
          </div>
          <form onSubmit={changePassword} className="max-w-xl space-y-4">
            <div><label htmlFor="current-password" className="mb-1.5 block text-sm font-semibold text-gray-700 dark:text-slate-200">Current password</label><input id="current-password" type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-gray-900 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-white/10 dark:bg-white/5 dark:text-white" /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label htmlFor="new-password" className="mb-1.5 block text-sm font-semibold text-gray-700 dark:text-slate-200">New password</label><input id="new-password" type="password" autoComplete="new-password" minLength={6} maxLength={128} required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-gray-900 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-white/10 dark:bg-white/5 dark:text-white" /></div>
              <div><label htmlFor="confirm-password" className="mb-1.5 block text-sm font-semibold text-gray-700 dark:text-slate-200">Confirm new password</label><input id="confirm-password" type="password" autoComplete="new-password" minLength={6} maxLength={128} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-gray-900 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-white/10 dark:bg-white/5 dark:text-white" /></div>
            </div>
            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
              <p className={`min-h-5 text-sm ${passwordMessage?.error ? "text-red-700 dark:text-red-300" : "text-emerald-700 dark:text-emerald-300"}`} role="status" aria-live="polite">{passwordMessage?.text}</p>
              <button type="submit" disabled={passwordSaving || !currentPassword || !newPassword || !confirmPassword} className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 py-3 font-bold text-white shadow-sm transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-violet-300 dark:text-slate-950 dark:hover:bg-violet-200"><KeyRound className="h-4 w-4" />{passwordSaving ? "Updating…" : "Update password"}</button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
