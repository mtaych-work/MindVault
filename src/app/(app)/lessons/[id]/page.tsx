"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, XCircle, Sparkles, ArrowLeft, ArrowRight, Home, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import ThemeToggle from "@/components/ThemeToggle";
import {
  builtinIllustration,
  colorHex,
  deriveTags,
  isSafeSvg,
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

export default function LessonPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("content");
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizResult, setQuizResult] = useState<{ correct: number; total: number } | null>(null);
  const [nextLesson, setNextLesson] = useState<NextLesson | null>(null);
  const [continuing, setContinuing] = useState(false);
  const [continueError, setContinueError] = useState("");

  useEffect(() => {
    setLoading(true);
    setLesson(null);
    fetch(`/api/lessons/${params.id}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setLoadError(`${res.status} ${data.error ?? res.statusText}`);
          return;
        }
        setLesson(data.lesson);
        setNextLesson(data.nextLesson ?? null);
      })
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : "Request failed");
      })
      .finally(() => {
        setLoading(false);
      });
  }, [params.id]);

  async function finishAndContinue() {
    if (!lesson) return;
    setContinuing(true);
    setContinueError("");
    try {
      const response = await fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lessonId: lesson.id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save your progress");
      router.push(nextLesson ? `/lessons/${nextLesson.id}` : "/dashboard");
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
            onClick={() => router.push("/dashboard")}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition"
          >
            <ArrowLeft className="h-4 w-4" /> Back to dashboard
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

  const handleQuizSubmit = () => {
    let correct = 0;
    questions.forEach((q) => {
      if (quizAnswers[q.id] === q.correctAnswer) correct += 1;
    });
    setQuizResult({ correct, total: questions.length });
  };

  const contentItems = lesson.contents.filter((c) => c.type !== "quiz" && c.type !== "visual" && c.type !== "source");
  const categoryName = lesson.category?.name || "General";
  const heroColor = colorHex(lesson.category?.color);
  const generatedVisual = lesson.contents.find((c) => c.type === "visual" && isSafeSvg(c.content));
  const source = lesson.contents.find((c) => c.type === "source")?.content;
  const heroArt = generatedVisual
    ? generatedVisual.content
    : builtinIllustration(lesson.title, lesson.category?.color);
  const heroTags = deriveTags(categoryName, lesson.title);

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50 via-purple-50 to-slate-50">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold">
                M
              </div>
              <span className="font-bold text-xl text-slate-800 tracking-tight">MindVault</span>
            </div>
            <div className="flex items-center gap-4">
              <ThemeToggle />
              <button
                onClick={() => router.push("/dashboard")}
                className="flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-indigo-600 transition"
              >
                <ArrowLeft className="h-4 w-4" /> Back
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
              alt={`Diagram for ${lesson.title}`}
              className="h-52 w-full max-w-lg object-contain pt-4"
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
          </div>
        </div>


        {/* Tabs */}
        <div className="flex gap-1 mb-6 border-b border-slate-200">
          <button
            onClick={() => setActiveTab("content")}
            className={cn(
              "px-4 py-3 text-sm font-medium transition-colors border-b-2",
              activeTab === "content"
                ? "border-indigo-600 text-indigo-600 bg-indigo-50"
                : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"
            )}
          >
            Content
          </button>
          {questions.length > 0 && (
            <button
              onClick={() => setActiveTab("quiz")}
              className={cn(
                "px-4 py-3 text-sm font-medium transition-colors border-b-2",
                activeTab === "quiz"
                  ? "border-indigo-600 text-indigo-600 bg-indigo-50"
                  : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"
              )}
            >
              Quiz ({questions.length})
            </button>
          )}
        </div>

        {/* Content tab */}
        {activeTab === "content" && (
          <div className="space-y-6">
            {contentItems.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 md:p-8"
              >
                {item.type === "text" && (
                  <div className="prose prose-indigo max-w-none text-slate-700 leading-relaxed">
                    {item.content}
                  </div>
                )}
                {item.type === "illustration" && (
                  <div className="flex flex-col items-center gap-4">
                    <img
                      src={svgDataUrl(builtinIllustration(`${lesson.title}${item.id}`, lesson.category?.color))}
                      alt=""
                      className="mx-auto h-auto w-full max-w-md"
                    />
                    <p className="text-center text-slate-500 dark:text-slate-400 italic">{item.content}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Quiz tab */}
        {activeTab === "quiz" && questions.length > 0 && (
          <div className="space-y-4">
            {questions.map((q) => (
              <div key={q.id} className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                <p className="font-semibold text-slate-800 mb-4">{q.question}</p>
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
                          ? "border-indigo-600 bg-indigo-50 text-indigo-700 font-medium"
                          : "border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50"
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
          <div className="mt-6 bg-white rounded-2xl shadow-sm border border-slate-200 p-6 text-center">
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
            <h2 className="text-xl font-bold text-slate-900 mb-2">
              {quizResult.correct === quizResult.total
                ? "Perfect score!"
                : "Great effort!"}
            </h2>
            <p className="text-slate-600">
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
                {continuing ? "Saving progress…" : nextLesson ? "Finish & continue" : "Finish lesson"}<ArrowRight className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => router.push("/dashboard")} className="inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-white/70 hover:text-teal-800 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-teal-200"><Home className="h-4 w-4" /> Back to learning feed</button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
