"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BookOpen, CheckCircle2, Clock3, LoaderCircle, Plus, Sparkles, Trash2, Users, X } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { isSafeSvg, svgDataUrl } from "@/lib/presentation";

type LessonContent = { id: string; type: string; content: string; order: number };
type PendingLesson = {
  id: string;
  title: string;
  description: string | null;
  estimatedMinutes: number;
  category: { id: string; name: string; color: string };
  contents: LessonContent[];
};
type ReviewCategory = { id: string; name: string };
type LearnerDraftLesson = { title: string; description?: string; source: string; estimatedMinutes?: number; paragraphs: string[]; keyTakeaways: string[]; quiz: { question: string; options: string[]; correctAnswer: number }[]; svg: string | null };
type LearnerSubmission = { id: string; categoryName: string; sourceSummary: string; lessonCount: number; createdAt: string; user: { name: string | null; email: string }; request?: { sources?: { type: string; reference: string; content?: string }[]; learningGoal?: string; lessonCount?: number } | null; draft: { category: { name: string }; lessons: LearnerDraftLesson[] } | null };
type SourceType = "book" | "website" | "article" | "idea";
type GenerationSource = { id: string; type: SourceType; reference: string; content: string };

function newSource(): GenerationSource {
  return { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, type: "book", reference: "", content: "" };
}

const DRAFT_STORAGE_KEY = "mindvault.generation.draft";

type SubmissionLessonCardProps = {
  submissionId: string;
  lesson: LearnerDraftLesson;
  index: number;
  busy: boolean;
  onReview: (submissionId: string, index: number, title: string, action: "approveLesson" | "rejectLesson", categoryId?: string) => void;
  categoryId?: string;
};

function SubmissionLessonCard({ submissionId, lesson, index, busy, onReview, categoryId }: SubmissionLessonCardProps) {
  return <article className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-slate-800">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
      {lesson.svg && isSafeSvg(lesson.svg) && <img src={svgDataUrl(lesson.svg)} alt={`Visual guide for ${lesson.title}`} className="max-h-36 w-full rounded-xl bg-slate-50 object-contain p-2 dark:bg-white/[0.04] sm:w-56" />}
      <div><h4 className="font-bold text-gray-900 dark:text-white">{index + 1}. {lesson.title}</h4>{lesson.description && <p className="mt-1 text-sm text-gray-600 dark:text-slate-300">{lesson.description}</p>}<p className="mt-1 text-xs text-gray-500 dark:text-slate-400">{lesson.estimatedMinutes ?? 3} min · {lesson.source}</p></div>
    </div>
    <div className="mt-3 space-y-2">{lesson.paragraphs.map((paragraph, paragraphIndex) => <p key={paragraphIndex} className="text-sm leading-6 text-gray-700 dark:text-slate-200">{paragraph}</p>)}</div>
    {lesson.keyTakeaways?.length > 0 && <div className="mt-3 rounded-xl bg-amber-50 p-3 dark:bg-amber-300/[0.06]"><p className="text-xs font-bold uppercase tracking-wide text-amber-800 dark:text-amber-200">Highlights</p><ul className="mt-1 list-inside list-disc text-sm text-gray-700 dark:text-slate-200">{lesson.keyTakeaways.map((item, takeawayIndex) => <li key={takeawayIndex}>{item}</li>)}</ul></div>}
    {lesson.quiz?.map((quiz, quizIndex) => <div key={quizIndex} className="mt-3 rounded-xl bg-violet-50 p-3 dark:bg-violet-300/[0.06]"><p className="text-xs font-bold uppercase tracking-wide text-violet-800 dark:text-violet-200">Quiz · answer {String.fromCharCode(65 + quiz.correctAnswer)}</p><p className="mt-1 text-sm font-semibold text-gray-900 dark:text-white">{quiz.question}</p><ul className="mt-1 list-inside list-disc text-sm text-gray-700 dark:text-slate-200">{quiz.options.map((option, optionIndex) => <li key={optionIndex}>{option}</li>)}</ul></div>)}
    <div className="mt-4 flex justify-end gap-2 border-t border-gray-100 pt-4 dark:border-white/10">
      <button type="button" onClick={() => onReview(submissionId, index, lesson.title, "rejectLesson")} disabled={busy} className="rounded-xl border border-red-200 px-3 py-2 text-sm font-bold text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-300/20 dark:text-red-300 dark:hover:bg-red-300/10">{busy ? "Saving…" : "Reject lesson"}</button>
      <button type="button" onClick={() => onReview(submissionId, index, lesson.title, "approveLesson", categoryId)} disabled={busy} className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50 dark:bg-emerald-300 dark:text-slate-950">{busy ? "Saving…" : "Approve and publish lesson"}</button>
    </div>
  </article>;
}

function formatQuiz(content: string): string {
  try {
    const quiz = JSON.parse(content) as { question?: string; options?: string[]; correctAnswer?: number };
    const options = Array.isArray(quiz.options) ? quiz.options : [];
    return [quiz.question ?? "Quiz question", ...options.map((option, index) => `${String.fromCharCode(65 + index)}. ${option}`), `Answer: ${options[quiz.correctAnswer ?? -1] ?? "Not provided"}`].join("\n");
  } catch {
    return content;
  }
}

function parseTakeaways(content?: string): string[] {
  if (!content) return [];
  try {
    const value: unknown = JSON.parse(content);
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export default function GenerationPage() {
  const [sources, setSources] = useState<GenerationSource[]>([newSource()]);
  const [audience, setAudience] = useState("");
  const [learningGoal, setLearningGoal] = useState("");
  const [lessonCount, setLessonCount] = useState(10);
  const [pending, setPending] = useState<PendingLesson[]>([]);
  const [submissions, setSubmissions] = useState<LearnerSubmission[]>([]);
  const [categories, setCategories] = useState<ReviewCategory[]>([]);
  const [submissionCategoryIds, setSubmissionCategoryIds] = useState<Record<string, string>>({});
  const [pendingCategoryIds, setPendingCategoryIds] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; kind: "success" | "warning" | "error" } | null>(null);
  const [draftReady, setDraftReady] = useState(false);
  const pendingGroups = useMemo(() => {
    const groups = new Map<string, PendingLesson[]>();
    for (const lesson of pending) {
      const groupId = lesson.contents.find((item) => item.type === "course_group")?.content || `category:${lesson.category.id}`;
      groups.set(groupId, [...(groups.get(groupId) ?? []), lesson]);
    }
    return Array.from(groups, ([id, lessons]) => ({ id, lessons }));
  }, [pending]);

  async function loadPending() {
    try {
      const [response, submissionsResponse, categoriesResponse] = await Promise.all([fetch("/api/admin/review"), fetch("/api/admin/submissions", { cache: "no-store" }), fetch("/api/categories")]);
      const [data, submissionsData, categoriesData] = await Promise.all([response.json(), submissionsResponse.json(), categoriesResponse.json()]);
      if (!response.ok) throw new Error(data.error || "Could not load review queue");
      if (!submissionsResponse.ok) throw new Error(submissionsData.error || "Could not load learner submissions");
      setPending(data.lessons ?? []);
      setSubmissions(submissionsData.submissions ?? []);
      setCategories(categoriesData.categories ?? []);
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Could not load review queue", kind: "error" });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadPending(); }, []);
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(DRAFT_STORAGE_KEY) ?? "null");
      if (saved && Array.isArray(saved.sources) && saved.sources.length > 0) {
        setSources(saved.sources);
        setAudience(typeof saved.audience === "string" ? saved.audience : "");
        setLearningGoal(typeof saved.learningGoal === "string" ? saved.learningGoal : "");
        setLessonCount(typeof saved.lessonCount === "number" ? saved.lessonCount : 10);
      }
    } catch {
      sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    }
    setDraftReady(true);
  }, []);
  useEffect(() => {
    if (!draftReady) return;
    sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify({ sources, audience, learningGoal, lessonCount }));
  }, [draftReady, sources, audience, learningGoal, lessonCount]);
  useEffect(() => {
    if (!generating) return;
    const timer = setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [generating]);

  async function generate(event: React.FormEvent) {
    event.preventDefault();
    setGenerating(true);
    setElapsed(0);
    setMessage(null);
    try {
      const response = await fetch("/api/generate/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sources: sources.map(({ type, reference, content }) => ({ type, reference, content })), audience, learningGoal, lessonCount }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Generation failed");
      const warnings: string[] = Array.isArray(data.warnings) ? data.warnings : [];
      setMessage({
        text: `${data.created} lesson(s) added to the review queue${data.skipped ? `; ${data.skipped} identical lesson(s) skipped` : ""}.${data.reviewModel ? ` Reviewed by ${data.reviewModel}.` : ""}${warnings.length ? ` ${warnings.join(" ")}` : ""}`,
        kind: warnings.length ? "warning" : "success",
      });
      setSources([newSource()]);
      await loadPending();
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Generation failed";
      setMessage({ text: `${reason} Your sources and brief are kept, so you can adjust them and try again, or use Clear form to start fresh.`, kind: "error" });
    } finally {
      setGenerating(false);
    }
  }

  function clearForm() {
    const hasContent = sources.some((item) => item.reference.trim() || item.content.trim()) || audience.trim() || learningGoal.trim();
    if (hasContent && !window.confirm("Clear all sources and the course brief?")) return;
    setSources([newSource()]);
    setAudience("");
    setLearningGoal("");
    setLessonCount(10);
    setMessage(null);
    sessionStorage.removeItem(DRAFT_STORAGE_KEY);
  }

  async function reviewLesson(id: string, action: "approve" | "reject", categoryId?: string) {
    if (action === "reject" && !window.confirm("Reject and permanently delete this draft lesson?")) return;
    setBusyId(id);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/review/${id}`, {
        method: action === "approve" ? "PATCH" : "DELETE",
        ...(action === "approve" ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ categoryId }) } : {}),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `Could not ${action} lesson`);
      setPending((items) => items.filter((item) => item.id !== id));
      setMessage({ text: action === "approve" ? "Lesson approved and published." : "Draft rejected and deleted.", kind: "success" });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : `Could not ${action} lesson`, kind: "error" });
    } finally {
      setBusyId(null);
    }
  }

  async function generateSubmission(id: string) {
    setBusyId(`submission:${id}`);
    setMessage(null);
    try {
      const response = await fetch("/api/generate/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionId: id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not generate requested course");
      setMessage({ text: `“${data.courseTitle}” was generated and reviewed. Review it below before publishing.`, kind: "success" });
      await loadPending();
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Could not generate requested course", kind: "error" });
    } finally {
      setBusyId(null);
    }
  }

  async function reviewSubmissionLesson(id: string, lessonIndex: number, lessonTitle: string, action: "approveLesson" | "rejectLesson", categoryId?: string) {
    if (action === "rejectLesson" && !window.confirm(`Reject “${lessonTitle}”? This lesson will not be published.`)) return;
    setBusyId(`submission:${id}`);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/submissions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, lessonIndex, lessonTitle, ...(categoryId ? { categoryId } : {}) }),
      });
      let data = await response.json();
      let duplicateDiscarded = false;
      if (!response.ok && data.duplicate) {
        const prompt = `${data.error || `“${lessonTitle}” is a duplicate.`}\n\nRemove this duplicate from the request without publishing it?`;
        if (!window.confirm(prompt)) {
          setMessage({ text: data.error || "This lesson duplicates existing course content.", kind: "warning" });
          return;
        }
        const discardResponse = await fetch(`/api/admin/submissions/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "rejectLesson", lessonIndex, lessonTitle }),
        });
        data = await discardResponse.json();
        if (!discardResponse.ok) throw new Error(data.error || "Could not remove duplicate lesson");
        duplicateDiscarded = true;
      } else if (!response.ok) {
        throw new Error(data.error || "Could not review this lesson");
      }
      setSubmissions((items) => items.flatMap((item) => {
        if (item.id !== id) return [item];
        if (data.remaining === 0) return [];
        if (!data.draft) return [item];
        return [{ ...item, draft: data.draft }];
      }));
      setMessage({ text: duplicateDiscarded ? `Duplicate “${lessonTitle}” was removed without publishing. ${data.remaining} lesson(s) remain in this request.` : action === "approveLesson" ? `“${lessonTitle}” was published. ${data.remaining} lesson(s) remain in this request.` : `“${lessonTitle}” was rejected. ${data.remaining} lesson(s) remain in this request.`, kind: duplicateDiscarded ? "warning" : "success" });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Could not review this lesson", kind: "error" });
    } finally {
      setBusyId(null);
    }
  }

  async function reviewSubmission(id: string, action: "reject") {
    if (!window.confirm("Reject this learner course request? It will not be generated or published.")) return;
    setBusyId(`submission:${id}`);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/submissions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `Could not ${action} course submission`);
      setSubmissions((items) => items.filter((item) => item.id !== id));
      setMessage({ text: "Course request rejected; no lessons were published.", kind: "success" });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : `Could not ${action} course submission`, kind: "error" });
    } finally {
      setBusyId(null);
    }
  }

  function updateSource(id: string, updates: Partial<GenerationSource>) {
    setSources((items) => items.map((item) => item.id === id ? { ...item, ...updates } : item));
  }

  return (
    <main className="min-h-screen bg-[#f5f7f2] dark:bg-[#101a1a]">
      <header className="sticky top-0 z-20 border-b border-gray-200 bg-white/85 backdrop-blur-xl dark:border-white/10 dark:bg-[#172625]/90">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/admin" className="inline-flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-teal-700 dark:text-slate-300 dark:hover:text-teal-300"><ArrowLeft className="h-4 w-4" /> Admin</Link>
          <span className="font-bold text-gray-900 dark:text-white">Content Generation</span><ThemeToggle />
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div><p className="text-xs font-extrabold uppercase tracking-[.16em] text-teal-700 dark:text-teal-300">Create · Review · Publish</p><h1 className="mt-1 text-3xl font-black tracking-tight text-gray-900 dark:text-white">Content Generation</h1><p className="mt-2 max-w-2xl text-sm text-gray-600 dark:text-slate-300">Create courses from books, webpages, article text, or your own ideas. New lessons stay unpublished until an admin reviews and approves them.</p></div>
          <div className="rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-semibold text-violet-800 dark:border-violet-300/15 dark:bg-violet-300/10 dark:text-violet-200"><Sparkles className="mr-2 inline h-4 w-4" />{pending.length + submissions.length} awaiting review</div>
        </div>

        <form onSubmit={generate} className="mb-8 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-slate-800 sm:p-8">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">Generate a mini-course</h2>
          <p className="mt-1 text-sm text-gray-600 dark:text-slate-300">Combine up to five sources into one course. The generation model adds a teaching visual only when it helps explain the lesson, then a separate review model checks the course before it enters the admin approval queue.</p>
          <div className="mt-5 space-y-4">
            {sources.map((item, index) => (
              <div key={item.id} className="rounded-2xl border border-gray-200 bg-gray-50/70 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                <div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-bold text-gray-800 dark:text-slate-100">Source {index + 1}</h3>{sources.length > 1 && <button type="button" onClick={() => setSources((items) => items.filter((sourceItem) => sourceItem.id !== item.id))} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-gray-500 hover:bg-red-50 hover:text-red-700 dark:text-slate-400 dark:hover:bg-red-300/10 dark:hover:text-red-200"><X className="h-3.5 w-3.5" />Remove</button>}</div>
                <div className="grid gap-3 sm:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)]">
                  <select aria-label={`Source ${index + 1} type`} value={item.type} onChange={(event) => updateSource(item.id, { type: event.target.value as SourceType })} className="rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-white/10 dark:bg-slate-800 dark:text-white">
                    <option value="book">Book</option><option value="website">Website URL</option><option value="article">Article text</option><option value="idea">Idea or topic</option>
                  </select>
                  <input type={item.type === "website" ? "url" : "text"} required value={item.reference} onChange={(event) => updateSource(item.id, { reference: event.target.value })} placeholder={item.type === "book" ? "e.g. The 7 Habits of Highly Effective People" : item.type === "website" ? "https://example.com/article" : item.type === "article" ? "Article title or source name" : "e.g. Building better habits"} className="min-w-0 rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-white/10 dark:bg-slate-800 dark:text-white" />
                </div>
                {(item.type === "article" || item.type === "idea" || item.type === "book") && <textarea required={item.type === "article"} value={item.content} onChange={(event) => updateSource(item.id, { content: event.target.value })} rows={4} maxLength={20000} placeholder={item.type === "article" ? "Paste the article text here (at least 200 characters)…" : item.type === "book" ? "Optional: add your notes, chapter headings, or key points to improve coverage…" : "Add context, your own notes, or the perspective you want covered…"} className="mt-3 w-full resize-y rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-white/10 dark:bg-slate-800 dark:text-white" />}
                <p className="mt-2 text-xs text-gray-500 dark:text-slate-400">{item.type === "website" ? "Fetches public HTTPS article text. If the site blocks access, add it as an Article and paste its text." : item.type === "article" ? "Paste at least 200 characters. The source name is shown on lessons." : item.type === "idea" ? "Add optional context; the idea itself is the source." : "For broader coverage, add your own notes or key points. A title alone can only produce a best-effort summary of the model’s known ideas."}</p>
              </div>
            ))}
            <button type="button" disabled={sources.length >= 5} onClick={() => setSources((items) => [...items, newSource()])} className="inline-flex items-center gap-2 rounded-xl border border-dashed border-teal-400 px-4 py-2.5 text-sm font-bold text-teal-800 transition hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-teal-300/30 dark:text-teal-200 dark:hover:bg-teal-300/10"><Plus className="h-4 w-4" />Add another source <span className="font-medium opacity-70">({sources.length}/5)</span></button>
          </div>
          <div className="mt-6 rounded-2xl bg-teal-50/70 p-4 dark:bg-teal-300/[0.06]">
            <h3 className="font-bold text-gray-900 dark:text-white">Course brief <span className="text-xs font-medium text-gray-500 dark:text-slate-400">optional</span></h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-gray-600 dark:text-slate-300">Audience<input value={audience} onChange={(event) => setAudience(event.target.value)} maxLength={300} placeholder="e.g. first-time managers" className="mt-1.5 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm font-normal text-gray-900 outline-none focus:border-teal-500 dark:border-white/10 dark:bg-slate-800 dark:text-white" /></label>
              <label className="text-xs font-semibold text-gray-600 dark:text-slate-300">Number of lessons<select value={lessonCount} onChange={(event) => setLessonCount(Number(event.target.value))} className="mt-1.5 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm font-normal text-gray-900 outline-none focus:border-teal-500 dark:border-white/10 dark:bg-slate-800 dark:text-white">{Array.from({ length: 10 }, (_, index) => index + 3).map((count) => <option key={count} value={count}>{count} lessons</option>)}</select></label>
              <label className="text-xs font-semibold text-gray-600 dark:text-slate-300 sm:col-span-2">Learning goal<textarea value={learningGoal} onChange={(event) => setLearningGoal(event.target.value)} maxLength={1000} rows={2} placeholder="What should learners understand or be able to do?" className="mt-1.5 w-full resize-y rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm font-normal text-gray-900 outline-none focus:border-teal-500 dark:border-white/10 dark:bg-slate-800 dark:text-white" /></label>
            </div>
            <p className="mt-3 text-xs text-gray-500 dark:text-slate-400">The LLM will find shared principles, note meaningful differences, and attach source labels to each lesson. Total pasted text across sources is limited to 40,000 characters.</p>
          </div>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <button type="submit" disabled={generating} className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 font-bold text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-300 dark:text-slate-950 dark:hover:bg-teal-200"><Sparkles className="h-4 w-4" />{generating ? "Generating…" : "Generate course"}</button>
            <button type="button" onClick={clearForm} disabled={generating} className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-5 py-3 font-bold text-gray-700 transition hover:bg-gray-50 disabled:opacity-60 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-white/5"><Trash2 className="h-4 w-4" />Clear form</button>
          </div>
          {generating && <div className="mt-4" role="status" aria-live="polite"><div role="progressbar" aria-label="Course generation" aria-valuetext="Generation in progress" className="relative h-2 w-full overflow-hidden rounded-full bg-teal-100 dark:bg-teal-300/10"><div aria-hidden="true" className="progress-indeterminate rounded-full bg-teal-600 dark:bg-teal-300" /></div><p className="mt-2 flex items-center gap-2 text-sm text-gray-500 dark:text-slate-400"><LoaderCircle className="h-4 w-4 shrink-0 animate-spin text-teal-700 dark:text-teal-300" />Still generating your course… {elapsed}s elapsed. Keep this page open.</p></div>}
          {message && <p className={`mt-4 text-sm font-medium ${message.kind === "success" ? "text-emerald-700 dark:text-emerald-300" : message.kind === "warning" ? "text-amber-800 dark:text-amber-200" : "text-red-700 dark:text-red-300"}`} role="status" aria-live="polite">{message.text}</p>}
        </form>

        <section>
          <div className="mb-4 flex items-center gap-2"><BookOpen className="h-5 w-5 text-teal-700 dark:text-teal-300" /><h2 className="text-xl font-black text-gray-900 dark:text-white">Review queue</h2><span className="rounded-full bg-gray-200 px-2.5 py-0.5 text-xs font-bold text-gray-700 dark:bg-white/10 dark:text-slate-200">{pending.length}</span></div>
          {loading ? <p className="rounded-2xl bg-white p-8 text-center text-gray-500 dark:bg-slate-800 dark:text-slate-400">Loading drafts…</p> : pending.length === 0 ? <div className="rounded-3xl border border-dashed border-gray-300 bg-white/60 p-10 text-center dark:border-white/15 dark:bg-white/5"><CheckCircle2 className="mx-auto h-9 w-9 text-emerald-600 dark:text-emerald-300" /><h3 className="mt-3 font-bold text-gray-900 dark:text-white">Nothing to review</h3><p className="mt-1 text-sm text-gray-500 dark:text-slate-400">Generated courses will appear here as drafts.</p></div> : <div className="space-y-5">{pendingGroups.map((group) => <div key={group.id} className="space-y-3 rounded-3xl border border-teal-100 bg-teal-50/50 p-4 dark:border-teal-300/15 dark:bg-teal-300/[0.03]"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h3 className="font-bold text-gray-900 dark:text-white">Course · {group.lessons[0].category.name}</h3><p className="text-sm text-gray-500 dark:text-slate-400">{group.lessons.length} lesson(s) · approve or reject each lesson below</p></div><label className="block min-w-0 text-sm font-semibold text-gray-700 dark:text-slate-200 sm:w-72">Course category<select aria-label={`Category for course ${group.lessons[0].category.name}`} value={pendingCategoryIds[group.id] ?? group.lessons[0].category.id} onChange={(event) => setPendingCategoryIds((values) => ({ ...values, [group.id]: event.target.value }))} className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 dark:border-white/10 dark:bg-slate-800">{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label></div>{group.lessons.map((lesson) => {
            const source = lesson.contents.find((item) => item.type === "source")?.content;
            const visual = lesson.contents.find((item) => item.type === "visual")?.content;
            const paragraphs = lesson.contents.filter((item) => item.type === "text");
            const quizzes = lesson.contents.filter((item) => item.type === "quiz");
            const takeaways = parseTakeaways(lesson.contents.find((item) => item.type === "takeaways")?.content);
            return <article key={lesson.id} className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-sm dark:border-white/10 dark:bg-slate-800">
              <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-start sm:p-6"><div className="min-w-0"><div className="mb-2 flex flex-wrap items-center gap-2"><span className="rounded-full px-3 py-1 text-xs font-bold text-white" style={{ backgroundColor: lesson.category.color }}>{lesson.category.name}</span><span className="inline-flex items-center gap-1 text-xs text-gray-500 dark:text-slate-400"><Clock3 className="h-3.5 w-3.5" />{lesson.estimatedMinutes} min</span>{source && <span className="text-xs text-gray-500 dark:text-slate-400">Source: {source}</span>}</div><h3 className="text-xl font-extrabold text-gray-900 dark:text-white">{lesson.title}</h3>{lesson.description && <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-slate-300">{lesson.description}</p>}<p className="mt-3 text-xs font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">Pending approval</p></div><div className="flex shrink-0 gap-2"><button type="button" onClick={() => reviewLesson(lesson.id, "approve", pendingCategoryIds[group.id] ?? group.lessons[0].category.id)} disabled={busyId === lesson.id} className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-800 disabled:opacity-50 dark:bg-emerald-300 dark:text-slate-950">Approve</button><button type="button" onClick={() => reviewLesson(lesson.id, "reject")} disabled={busyId === lesson.id} className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3 py-2.5 text-sm font-bold text-red-700 transition hover:bg-red-50 disabled:opacity-50 dark:border-red-300/20 dark:text-red-300 dark:hover:bg-red-300/10"><Trash2 className="h-4 w-4" />Reject</button></div></div>
              <details className="border-t border-gray-100 dark:border-white/10"><summary className="cursor-pointer px-5 py-3 text-sm font-semibold text-teal-700 hover:bg-teal-50/60 dark:text-teal-300 dark:hover:bg-white/5 sm:px-6">Preview lesson content</summary><div className="space-y-4 bg-gray-50/70 p-5 dark:bg-black/10 sm:p-6">{visual && isSafeSvg(visual) && <img src={svgDataUrl(visual)} alt={`Visual guide for ${lesson.title}`} className="mx-auto max-h-56 w-full max-w-lg object-contain" />}{paragraphs.map((item) => <p key={item.id} className="text-sm leading-7 text-gray-700 dark:text-slate-200">{item.content}</p>)}{takeaways.length > 0 && <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-300/15 dark:bg-amber-300/[0.06]"><p className="text-xs font-bold uppercase tracking-wide text-amber-800 dark:text-amber-200">Key takeaways</p><ul className="mt-2 list-inside list-disc space-y-1 text-sm text-gray-700 dark:text-slate-200">{takeaways.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul></div>}{quizzes.map((item) => <div key={item.id} className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-slate-800"><p className="text-xs font-bold uppercase tracking-wide text-violet-700 dark:text-violet-300">Quiz preview</p><pre className="mt-2 whitespace-pre-wrap break-words font-sans text-sm text-gray-700 dark:text-slate-200">{formatQuiz(item.content)}</pre></div>)}</div></details>
            </article>;
          })}</div>)}</div>}
        </section>

        <section className="mb-10">
          <div className="mb-4 flex items-center gap-2"><Users className="h-5 w-5 text-violet-700 dark:text-violet-300" /><h2 className="text-xl font-black text-gray-900 dark:text-white">Learner course requests</h2><span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-bold text-violet-800 dark:bg-violet-300/10 dark:text-violet-200">{submissions.length}</span></div>
          {loading ? <p className="rounded-2xl bg-white p-6 text-sm text-gray-500 dark:bg-slate-800 dark:text-slate-400">Loading learner submissions…</p> : submissions.length === 0 ? <div className="rounded-2xl border border-dashed border-gray-300 bg-white/60 p-6 text-sm text-gray-500 dark:border-white/15 dark:bg-white/5 dark:text-slate-400">No learner submissions are waiting for review.</div> : <div className="space-y-4">{submissions.map((submission) => <article key={submission.id} className="overflow-hidden rounded-3xl border border-violet-100 bg-white shadow-sm dark:border-violet-300/15 dark:bg-slate-800">
            <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-start sm:p-6"><div className="min-w-0"><div className="mb-2 flex flex-wrap items-center gap-2"><span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-800 dark:bg-violet-300/15 dark:text-violet-200">{submission.categoryName}</span><span className="text-xs text-gray-500 dark:text-slate-400">{submission.lessonCount} lessons · Submitted {new Date(submission.createdAt).toLocaleDateString()}</span></div><h3 className="text-xl font-extrabold text-gray-900 dark:text-white">{submission.user.name || submission.user.email}</h3><p className="mt-1 text-sm text-gray-600 dark:text-slate-300">{submission.user.email}</p><p className="mt-2 text-xs text-gray-500 dark:text-slate-400">Requested source: {submission.sourceSummary}</p>{submission.request?.learningGoal && <p className="mt-1 text-xs text-gray-500 dark:text-slate-400">Learning goal: {submission.request.learningGoal}</p>}<p className="mt-2 text-xs font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">{submission.request ? "Waiting for admin generation" : "Generated and reviewed · awaiting your decision"}</p></div>{submission.request && <div className="flex shrink-0 gap-2"><button type="button" onClick={() => generateSubmission(submission.id)} disabled={busyId === `submission:${submission.id}`} className="rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-violet-800 disabled:opacity-50 dark:bg-violet-300 dark:text-slate-950">{busyId === `submission:${submission.id}` ? "Generating…" : "Generate course"}</button><button type="button" onClick={() => reviewSubmission(submission.id, "reject")} disabled={busyId === `submission:${submission.id}`} className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3 py-2.5 text-sm font-bold text-red-700 transition hover:bg-red-50 disabled:opacity-50 dark:border-red-300/20 dark:text-red-300 dark:hover:bg-red-300/10"><Trash2 className="h-4 w-4" />Reject request</button></div>}</div>
            {submission.draft ? <details open className="border-t border-gray-100 dark:border-white/10"><summary className="cursor-pointer px-5 py-3 text-sm font-semibold text-violet-700 hover:bg-violet-50/60 dark:text-violet-300 dark:hover:bg-white/5 sm:px-6">Review each lesson ({submission.draft.lessons.length} awaiting decision)</summary><div className="space-y-4 bg-gray-50/70 p-5 dark:bg-black/10 sm:p-6"><label className="block max-w-md text-sm font-semibold text-gray-700 dark:text-slate-200">Publish course under category<select value={submissionCategoryIds[submission.id] ?? categories.find((category) => category.name === submission.draft?.category.name)?.id ?? ""} onChange={(event) => setSubmissionCategoryIds((values) => ({ ...values, [submission.id]: event.target.value }))} className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 dark:border-white/10 dark:bg-slate-800"><option value="">Use proposed category: {submission.draft.category.name}</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>{submission.draft.lessons.map((lesson, index) => <SubmissionLessonCard key={`${lesson.title}-${index}`} submissionId={submission.id} lesson={lesson} index={index} busy={busyId === `submission:${submission.id}`} onReview={reviewSubmissionLesson} categoryId={submissionCategoryIds[submission.id] ?? categories.find((category) => category.name === submission.draft?.category.name)?.id} />)}</div></details> : submission.request ? <p className="border-t border-violet-100 p-4 text-sm text-violet-700 dark:border-violet-300/15 dark:text-violet-200">This request is waiting for an admin to generate its course.</p> : <p className="border-t border-red-200 p-4 text-sm text-red-700 dark:border-red-300/20 dark:text-red-200">The saved course draft could not be read; reject this submission.</p>}
          </article>)}</div>}
        </section>

      </div>
    </main>
  );
}
