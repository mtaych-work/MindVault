"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, XCircle, Sparkles, ArrowLeft, ArrowRight, Home, BookOpen, Bookmark } from "lucide-react";
import { cn } from "@/lib/utils";
import ThemeToggle from "@/components/ThemeToggle";
import MindVaultBrand from "@/components/MindVaultBrand";
import SaveLessonButton from "@/components/SaveLessonButton";
import LearnMore from "@/components/LearnMore";
import QuickChallenge, { type QuickChallengeItem } from "@/components/QuickChallenge";
import { DEEP_DIVE_CONTENT_TYPE, type DeepDive, parseDeepDiveContent } from "@/lib/deep-dives";
import {
  colorHex,
  deriveTags,
  isSafeHeaderSvg,
  isSafeSvg,
  lessonSupportingDiagram,
  builtinIllustration,
  svgRelevanceScore,
  svgDataUrl,
} from "@/lib/presentation";

interface Lesson {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  category: { name: string; color?: string | null } | null;
  estimatedMinutes: number | null;
  contents: Array<{
    id: string;
    type: string;
    content: string;
    order: number;
  }>;
}

interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number;
}

interface NextLesson {
  id: string;
  title: string;
  categoryName: string;
}
interface LearningPathProgress {
  categoryName: string;
  position: number;
  total: number;
  completed: number;
}

export default function LessonPage({ params, guestMode = false }: { params: { id: string }; guestMode?: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathId = searchParams.get("path");
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("content");
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizResult, setQuizResult] = useState<{ correct: number; total: number } | null>(null);
  const [nextLesson, setNextLesson] = useState<NextLesson | null>(null);
  const [viewerId, setViewerId] = useState("");
  const [quickChallenges, setQuickChallenges] = useState<QuickChallengeItem[]>([]);
  const [learningPath, setLearningPath] = useState<LearningPathProgress | null>(null);
  const [continuing, setContinuing] = useState(false);
  const [continueError, setContinueError] = useState("");
  const [showBrainBreak, setShowBrainBreak] = useState(false);

  useEffect(() => {
    setLoading(true);
    setLesson(null);
    fetch(`${guestMode ? "/api/guest/lessons" : "/api/lessons"}/${params.id}${pathId ? `?path=${encodeURIComponent(pathId)}` : ""}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setLoadError(`${res.status} ${data.error ?? res.statusText}`);
          return;
        }
        setLesson(data.lesson);
        setNextLesson(data.nextLesson ?? null);
        setViewerId(data.viewerId ?? "");
        setQuickChallenges(data.quickChallenges ?? []);
        setLearningPath(data.learningPath ?? null);
      })
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : "Request failed");
      })
      .finally(() => {
        setLoading(false);
      });
  }, [guestMode, params.id, pathId]);

  function lessonHref(lessonId: string) {
    return `${guestMode ? "/try/lesson" : "/lessons"}/${lessonId}${pathId ? `?path=${encodeURIComponent(pathId)}` : ""}`;
  }

  async function finishAndContinue() {
    if (!lesson) return;
    setContinuing(true);
    setContinueError("");
    try {
      if (guestMode) {
        const brainBreaksEnabled = window.localStorage.getItem("mindvault-brain-breaks") !== "disabled";
        if (brainBreaksEnabled && quickChallenges.length > 0 && Math.random() < 0.4) {
          setShowBrainBreak(true);
          setContinuing(false);
        } else {
          router.push(nextLesson ? lessonHref(nextLesson.id) : "/try");
        }
        return;
      }
      const response = await fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lessonId: lesson.id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save your progress");
      const brainBreaksEnabled = window.localStorage.getItem("mindvault-brain-breaks") !== "disabled";
      if (brainBreaksEnabled && quickChallenges.length > 0 && Math.random() < 0.4) {
        setShowBrainBreak(true);
        setContinuing(false);
      } else {
        router.push(nextLesson ? lessonHref(nextLesson.id) : "/dashboard");
      }
    } catch (error) {
      setContinueError(error instanceof Error ? error.message : "Could not save your progress");
      setContinuing(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!lesson) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md text-center bg-white rounded-2xl shadow-sm p-8 border border-slate-200">
          <XCircle className="mx-auto mb-4 h-12 w-12 text-red-500" />
          <h1 className="text-xl font-semibold text-slate-900">Lesson not found</h1>
          <p className="text-slate-500 mt-2">The lesson you&apos;re looking for doesn&apos;t exist.</p>
          {loadError && (
            <p className="text-xs text-slate-400 mt-3 font-mono break-all">Details: {loadError}</p>
          )}
          <button
            onClick={() => router.push(guestMode ? "/try" : "/dashboard")}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition"
          >
            <ArrowLeft className="h-4 w-4" /> {guestMode ? "Back to sample lessons" : "Back to dashboard"}
          </button>
        </div>
      </div>
    );
  }

  const questions: QuizQuestion[] = lesson.contents
    .filter((c) => c.type === "quiz")
    .map((c) => {
      try {
        const parsed = JSON.parse(c.content);
        return {
          id: c.id,
          question: parsed.question,
          options: parsed.options,
          correctAnswer: parsed.correctAnswer,
        };
      } catch {
        return null;
      }
    })
    .filter(Boolean) as QuizQuestion[];
  const takeawaysContent = lesson.contents.find((item) => item.type === "takeaways");
  let keyTakeaways: string[] = [];
  if (takeawaysContent) {
    try {
      const parsed: unknown = JSON.parse(takeawaysContent.content);
      if (Array.isArray(parsed)) keyTakeaways = parsed.filter((item): item is string => typeof item === "string");
    } catch { keyTakeaways = []; }
  }

  const handleQuizSubmit = () => {
    let correct = 0;
    questions.forEach((q) => {
      if (quizAnswers[q.id] === q.correctAnswer) correct += 1;
    });
    setQuizResult({ correct, total: questions.length });
  };

  const categoryName = lesson.category?.name || "General";
  const heroColor = colorHex(lesson.category?.color);
  const contentItems = lesson.contents
    .filter((c) => c.type !== "quiz" && c.type !== "visual" && c.type !== "source" && c.type !== "takeaways" && c.type !== "header" && c.type !== DEEP_DIVE_CONTENT_TYPE)
    .filter((item) => item.type !== "illustration" || Boolean(lessonSupportingDiagram([item.content], lesson.category?.color)));
  const deepDivesByParagraph = new Map<number, DeepDive[]>();
  for (const row of lesson.contents) {
    if (row.type !== DEEP_DIVE_CONTENT_TYPE) continue;
    const dive = parseDeepDiveContent(row.content);
    if (!dive) continue;
    deepDivesByParagraph.set(dive.paragraphIndex, [...(deepDivesByParagraph.get(dive.paragraphIndex) ?? []), dive]);
  }
  const paragraphItems = contentItems.filter((item) => item.type === "text");
  const paragraphIndexById = new Map(paragraphItems.map((item, index) => [item.id, index]));
  const source = lesson.contents.find((c) => c.type === "source")?.content;
  const heroArt = lesson.contents.find((item) => item.type === "header" && isSafeHeaderSvg(item.content))?.content ?? builtinIllustration(lesson.title, lesson.category?.color);
  const generatedVisualMatch = lesson.contents
    .filter((item) => item.type === "visual" && isSafeSvg(item.content))
    .flatMap((visual) => contentItems.filter((item) => item.type === "text").map((paragraph) => ({
      visual,
      paragraph,
      score: svgRelevanceScore(visual.content, paragraph.content),
    })))
    .filter((match) => match.score > 0)
    .sort((a, b) => b.score - a.score)[0];
  const generatedVisual = generatedVisualMatch?.visual;
  const generatedVisualAnchorId = generatedVisualMatch?.paragraph.id;
  const inlineDiagramMatch = generatedVisual ? undefined : contentItems
    .filter((item) => item.type === "text")
    .map((item) => ({ itemId: item.id, svg: lessonSupportingDiagram([item.content], lesson.category?.color) }))
    .find((item) => item.svg);
  const heroTags = deriveTags(categoryName, lesson.title);

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50 via-purple-50 to-slate-50 dark:from-[#101a1a] dark:via-[#172625] dark:to-[#211e38]">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur border-b border-slate-200 sticky top-0 z-20 dark:bg-[#172625]/90 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-3 h-16">
            <div className="flex min-w-0 items-center gap-2">
              <Link href={guestMode ? "/try" : "/dashboard"} aria-label="MindVault home" className="rounded transition hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"><MindVaultBrand /></Link>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <ThemeToggle />
              {guestMode && <Link href="/" aria-label="Main page" className="inline-flex h-10 items-center gap-2 rounded-xl border border-gray-200 bg-white/70 px-3.5 text-sm font-semibold text-gray-600 shadow-sm transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-teal-300/30 dark:hover:bg-teal-300/10 dark:hover:text-teal-200"><Home className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Main page</span></Link>}
              {!guestMode && <Link href="/saved" className="inline-flex h-10 items-center gap-2 rounded-xl border border-gray-200 bg-white/70 px-3.5 text-sm font-semibold text-gray-600 shadow-sm transition hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-amber-300/30 dark:hover:bg-amber-300/10 dark:hover:text-amber-200"><Bookmark className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Saved</span></Link>}
              <button
                onClick={() => router.push(guestMode ? "/try" : "/dashboard")}
                aria-label="Back"
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-gray-200 bg-white/70 px-3.5 text-sm font-semibold text-gray-600 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-indigo-300/30 dark:hover:bg-indigo-300/10 dark:hover:text-indigo-200"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" /> <span className="hidden sm:inline">Back</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        {/* Lesson header */}
        <div className="mb-8 overflow-hidden rounded-3xl bg-white shadow-md ring-1 ring-black/5 dark:bg-slate-800 dark:ring-white/10">
          <div
            className="relative flex items-center justify-center overflow-hidden p-6"
            style={{ background: `linear-gradient(135deg, ${heroColor}26, ${heroColor}66)` }}
          >
            <span className="absolute left-5 top-5 z-10 rounded-full border border-white/60 bg-white/75 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[.16em] text-slate-700 shadow-sm backdrop-blur dark:border-white/10 dark:bg-slate-950/40 dark:text-slate-100">
              Visual guide
            </span>
            <img
              src={svgDataUrl(heroArt)}
              alt={`Illustration for ${lesson.title}`}
              className="h-auto max-h-80 w-full max-w-lg object-contain pt-4"
            />
          </div>
          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span
                className="inline-flex items-center rounded-full px-3 py-1 text-xs font-bold text-white shadow-sm"
                style={{ backgroundColor: heroColor }}
              >
                {lesson.category?.name || "General"}
              </span>
              {heroTags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full px-2.5 py-0.5 text-xs font-semibold"
                  style={{ backgroundColor: `${heroColor}1a`, color: heroColor }}
                >
                  #{tag}
                </span>
              ))}
              <span className="ml-auto text-xs font-medium text-slate-500 dark:text-slate-400">
                {lesson.estimatedMinutes} min read
              </span>
            </div>
            <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white mb-2 tracking-tight">
              {lesson.title}
            </h1>
            {lesson.description && (
              <p className="text-slate-600 dark:text-slate-300 text-lg">{lesson.description}</p>
            )}
            {source && (
              <div className="mt-5 border-t border-slate-100 pt-3 dark:border-white/10" title={`Source: ${source}`}>
                <div className="flex min-w-0 items-start gap-2">
                  <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-300" />
                  <div className="min-w-0">
                    <span className="block text-[10px] font-extrabold uppercase tracking-[.14em] text-slate-500 dark:text-slate-400">Source</span>
                    <span className="mt-0.5 block break-words text-xs font-medium leading-5 text-slate-600 dark:text-slate-300">{source}</span>
                  </div>
                </div>
              </div>
            )}
            <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-4 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
              {learningPath && <div className="min-w-0 flex-1 rounded-xl bg-teal-50 px-4 py-3 dark:bg-teal-300/10">
                <div className="flex items-center justify-between gap-3 text-xs"><span className="font-bold text-teal-900 dark:text-teal-100">{learningPath.categoryName} path</span><span className="text-teal-800 dark:text-teal-200">Lesson {learningPath.position} of {learningPath.total} · {learningPath.completed} completed</span></div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-teal-900/10 dark:bg-white/10"><div className="h-full rounded-full bg-teal-600 transition-all dark:bg-teal-300" style={{ width: `${Math.round((learningPath.completed / Math.max(learningPath.total, 1)) * 100)}%` }} /></div>
              </div>}
              {viewerId && <SaveLessonButton userId={viewerId} lessonId={lesson.id} className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-bold text-amber-900 transition hover:bg-amber-100 dark:border-amber-300/20 dark:bg-amber-300/10 dark:text-amber-100 dark:hover:bg-amber-300/20" />}
            </div>
          </div>
        </div>


        {/* Tabs */}
        <div className="flex gap-1 mb-6 border-b border-slate-200 dark:border-white/10">
          <button
            onClick={() => setActiveTab("content")}
            className={cn(
              "px-4 py-3 text-sm font-medium transition-colors border-b-2",
              activeTab === "content"
                ? "border-indigo-600 text-indigo-600 bg-indigo-50 dark:border-indigo-300 dark:text-indigo-200 dark:bg-indigo-300/10"
                : "text-slate-500 hover:text-slate-700 hover:bg-slate-50 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-white/5"
            )}
          >
            Content
          </button>
          {keyTakeaways.length > 0 && (
            <button
              onClick={() => setActiveTab("highlights")}
              className={cn(
                "px-4 py-3 text-sm font-medium transition-colors border-b-2",
                activeTab === "highlights"
                  ? "border-amber-600 text-amber-700 bg-amber-50 dark:border-amber-300 dark:text-amber-200 dark:bg-amber-300/10"
                  : "text-slate-500 hover:text-slate-700 hover:bg-slate-50 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-white/5"
              )}
            >
              Highlights
            </button>
          )}
          {questions.length > 0 && (
            <button
              onClick={() => setActiveTab("quiz")}
              className={cn(
                "px-4 py-3 text-sm font-medium transition-colors border-b-2",
                activeTab === "quiz"
                  ? "border-indigo-600 text-indigo-600 bg-indigo-50"
                : "text-slate-500 hover:text-slate-700 hover:bg-slate-50 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-white/5"
              )}
            >
              Quiz ({questions.length})
            </button>
          )}
        </div>

        {/* Content tab */}
        {activeTab === "content" && (
          <div className="space-y-6">
            {contentItems.map((item) => {
              const inlineDiagram = item.id === inlineDiagramMatch?.itemId ? inlineDiagramMatch.svg : null;
              return (
                <div key={item.id} className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 md:p-8 dark:bg-slate-800 dark:border-white/10">
                {item.type === "text" && (
                  <>
                    <div className="prose prose-indigo max-w-none text-slate-700 leading-relaxed whitespace-pre-line dark:text-slate-200">{item.content}</div>
                    <LearnMore items={deepDivesByParagraph.get(paragraphIndexById.get(item.id) ?? -1) ?? []} />

                    {(inlineDiagram || (generatedVisual && item.id === generatedVisualAnchorId)) && (
                      <figure className="mt-6 border-t border-slate-100 pt-5 dark:border-white/10">
                        <img
                          src={svgDataUrl(generatedVisual && item.id === generatedVisualAnchorId ? generatedVisual.content : inlineDiagram!)}
                          alt={`Visual explanation for ${lesson.title}`}
                          className="mx-auto h-auto w-full max-w-md"
                        />
                        <figcaption className="mt-2 text-center text-xs font-medium text-slate-500 dark:text-slate-400">{generatedVisual && item.id === generatedVisualAnchorId ? "Illustration for this lesson" : "Visual explanation"}</figcaption>
                      </figure>
                    )}
                  </>
                )}
                {item.type === "illustration" && (
                  <div className="flex flex-col items-center gap-4">
                    <img
                      src={svgDataUrl(lessonSupportingDiagram([item.content], lesson.category?.color)!)}
                      alt={`Illustration supporting ${lesson.title}: ${item.content}`}
                      className="mx-auto h-auto w-full max-w-md"
                    />
                    <p className="text-center text-slate-500 dark:text-slate-400 italic">{item.content}</p>
                  </div>
                )}
              </div>
              );
            })}
          </div>
        )}

        {activeTab === "highlights" && keyTakeaways.length > 0 && (
          <section className="space-y-4" aria-label="Key lesson highlights">
            <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-5 dark:border-amber-300/15 dark:from-amber-300/[0.08] dark:to-slate-800 sm:p-7">
              <p className="text-xs font-extrabold uppercase tracking-[.15em] text-amber-800 dark:text-amber-200">Keep these in mind</p>
              <h2 className="mt-1 text-xl font-black text-slate-900 dark:text-white">Key takeaways</h2>
              <ul className="mt-5 space-y-3">
                {keyTakeaways.map((takeaway, index) => (
                  <li key={`${index}-${takeaway}`} className="flex gap-3 rounded-xl border border-amber-100 bg-white/80 p-4 text-sm leading-6 text-slate-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-200 text-xs font-black text-amber-900 dark:bg-amber-300/20 dark:text-amber-100">{index + 1}</span>
                    <span>{takeaway}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* Quiz tab */}
        {activeTab === "quiz" && questions.length > 0 && (
          <div className="space-y-4">
            {questions.map((q) => (
              <div key={q.id} className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 dark:bg-slate-800 dark:border-white/10">
                <p className="font-semibold text-slate-800 mb-4 dark:text-slate-100">{q.question}</p>
                <div className="space-y-2">
                  {q.options.map((opt, i) => (
                    <button
                      key={i}
                      onClick={() =>
                        setQuizAnswers({ ...quizAnswers, [q.id]: i })
                      }
                      className={cn(
                        "w-full text-left px-4 py-3 rounded-xl border transition-all text-sm",
                        quizAnswers[q.id] === i
                          ? "border-indigo-600 bg-indigo-50 text-indigo-700 font-medium dark:border-indigo-300 dark:bg-indigo-300/10 dark:text-indigo-200"
                          : "border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:border-white/20 dark:hover:bg-white/5"
                      )}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <div className="pt-4">
              <button
                onClick={handleQuizSubmit}
                disabled={Object.keys(quizAnswers).length !== questions.length}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                <CheckCircle2 className="h-4 w-4" /> Submit Quiz
              </button>
            </div>
          </div>
        )}

        {quizResult && (
          <div className="mt-6 bg-white rounded-2xl shadow-sm border border-slate-200 p-6 text-center dark:bg-slate-800 dark:border-white/10">
            <div className={`mb-4 h-12 w-12 rounded-full flex items-center justify-center mx-auto ${
              quizResult.correct === quizResult.total
                ? "bg-green-100 text-green-600"
                : "bg-amber-100 text-amber-600"
            }`}>
              {quizResult.correct === quizResult.total ? (
                <CheckCircle2 className="h-6 w-6" />
              ) : (
                <Sparkles className="h-6 w-6" />
              )}
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-2 dark:text-white">
              {quizResult.correct === quizResult.total
                ? "Perfect score!"
                : "Great effort!"}
            </h2>
            <p className="text-slate-600 dark:text-slate-300">
              {quizResult.correct} of {quizResult.total} correct
            </p>
          </div>
        )}

        <section className="mt-8 overflow-hidden rounded-3xl border border-teal-200 bg-gradient-to-br from-teal-50 via-white to-emerald-50 p-6 shadow-sm dark:border-teal-300/15 dark:from-[#183b36] dark:via-[#172625] dark:to-[#1c3935] sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[.16em] text-teal-700 dark:text-teal-300">Keep the momentum</p>
              <h2 className="mt-1 text-xl font-black text-slate-900 dark:text-white">{nextLesson ? "Your next idea is ready." : "Nice work. Your session is complete."}</h2>
              {nextLesson && <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Up next · {nextLesson.categoryName} · <span className="font-semibold">{nextLesson.title}</span></p>}
              {continueError && <p className="mt-2 text-sm font-medium text-red-700 dark:text-red-300" role="alert">{continueError}</p>}
            </div>
            <div className="flex shrink-0 flex-col gap-2 sm:items-end">
              <button type="button" onClick={finishAndContinue} disabled={continuing} className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 font-bold text-white shadow-md transition hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-300 dark:text-slate-950 dark:hover:bg-teal-200">
                {continuing ? (guestMode ? "Opening next lesson…" : "Saving progress…") : nextLesson ? "Finish & continue" : "Finish lesson"}<ArrowRight className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => router.push(guestMode ? "/try" : "/dashboard")} className="inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-white/70 hover:text-teal-800 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-teal-200"><Home className="h-4 w-4" /> {guestMode ? "Back to sample lessons" : "Back to learning feed"}</button>
            </div>
          </div>
        </section>
      </main>
      {showBrainBreak && <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/65 p-4 backdrop-blur-sm sm:grid sm:place-items-center"><div className="mx-auto w-full max-w-3xl py-6"><QuickChallenge challenges={quickChallenges} onContinue={() => router.push(nextLesson ? lessonHref(nextLesson.id) : guestMode ? "/try" : "/dashboard")} onDisable={() => { window.localStorage.setItem("mindvault-brain-breaks", "disabled"); router.push(nextLesson ? lessonHref(nextLesson.id) : guestMode ? "/try" : "/dashboard"); }} /></div></div>}
    </div>
  );
}
