"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, XCircle, Sparkles, ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import ThemeToggle from "@/components/ThemeToggle";

interface Lesson {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  category: { name: string } | null;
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

export default function LessonPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("content");
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizResult, setQuizResult] = useState<{ correct: number; total: number } | null>(null);

  useEffect(() => {
    fetch(`/api/lessons/${params.id}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setLoadError(`${res.status} ${data.error ?? res.statusText}`);
          return;
        }
        setLesson(data.lesson);
      })
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : "Request failed");
      })
      .finally(() => {
        setLoading(false);
      });
  }, [params.id]);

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

  const contentItems = lesson.contents.filter((c) => c.type !== "quiz");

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
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-700">
              {lesson.category?.name || "General"}
            </span>
            <span className="text-xs font-medium text-slate-400">
              {lesson.estimatedMinutes} min read
            </span>
          </div>
          <h1 className="text-3xl font-bold text-slate-900 mb-2 tracking-tight">{lesson.title}</h1>
          {lesson.description && (
            <p className="text-slate-600 text-lg">{lesson.description}</p>
          )}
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
                    <div className="w-full max-w-md bg-slate-50 rounded-xl border border-slate-200 p-4">
                      <div className="text-slate-400 text-sm italic mb-2">
                        {item.content}
                      </div>
                    </div>
                    <Sparkles className="h-5 w-5 text-indigo-400 animate-pulse" />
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
      </main>
    </div>
  );
}
