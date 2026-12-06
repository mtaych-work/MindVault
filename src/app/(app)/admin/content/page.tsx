"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Trash2, Edit3, BookOpen, LayoutGrid, Sparkles, LoaderCircle, X, CheckCircle2, Search, Eye, GitCompare } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import MindVaultBrand from "@/components/MindVaultBrand";
import { LessonCompareDialog, LessonViewDialog } from "@/components/admin/LessonReviewDialogs";
import { svgDataUrl } from "@/lib/presentation";

type Category = { id: string; name: string; slug: string };
type Lesson = { id: string; title: string; slug?: string; categoryId: string; readTime?: number; estimatedMinutes?: number; isPublished?: boolean; contents?: { type: string; content: string }[] };
type FormData = {
  id?: string;
  name?: string;
  title?: string;
  slug?: string;
  categoryId?: string;
  readTime?: string | number;
  source?: string;
};
type LessonEnhancement = {
  paragraphs: string[];
  keyTakeaways: string[];
  quiz: { question: string; options: string[]; correctAnswer: number };
  deepDives: { paragraphIndex: number; topic: string; body: string }[];
  visualSvg: string | null;
  headerSvg: string | null;
};
type EnhancementPreview = LessonEnhancement & { lessonId: string; lessonTitle: string; generatorModel: string; reviewModel: string };

function normalizeTitle(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9\u00c0-\uffff]+/g, " ").trim();
}

function titlesSimilar(a: string, b: string): boolean {
  const normalizedA = normalizeTitle(a);
  const normalizedB = normalizeTitle(b);
  if (!normalizedA || !normalizedB) return false;
  if (normalizedA === normalizedB) return true;
  const tokensA = new Set(normalizedA.split(" "));
  const tokensB = new Set(normalizedB.split(" "));
  const shared = Array.from(tokensA).filter((token) => tokensB.has(token)).length;
  const union = tokensA.size + tokensB.size - shared;
  return union > 0 && shared / union >= 0.6;
}

export default function ContentPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [activeTab, setActiveTab] = useState("categories");
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [formType, setFormType] = useState<"category" | "lesson">("category");
  const [formData, setFormData] = useState<FormData>({});
  const [searchText, setSearchText] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [migrationSourceId, setMigrationSourceId] = useState("");
  const [migrationTargetId, setMigrationTargetId] = useState("");
  const [migrating, setMigrating] = useState(false);
  const [migrationNotice, setMigrationNotice] = useState("");
  const [enhancingId, setEnhancingId] = useState<string | null>(null);
  const [enhancement, setEnhancement] = useState<EnhancementPreview | null>(null);
  const [enhancementError, setEnhancementError] = useState("");
  const [applyingEnhancement, setApplyingEnhancement] = useState(false);
  const [enhancementNotice, setEnhancementNotice] = useState("");
  const [enhancementStep, setEnhancementStep] = useState(0);
  useEffect(() => {
    if (!enhancingId) return;
    setEnhancementStep(0);
    const timer = setInterval(() => setEnhancementStep((step) => step + 1), 4000);
    return () => clearInterval(timer);
  }, [enhancingId]);
  const [viewingLessonId, setViewingLessonId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [duplicatesOnly, setDuplicatesOnly] = useState(false);
  const router = useRouter();
  const duplicateIds = useMemo(() => {
    const ids = new Set<string>();
    for (let i = 0; i < lessons.length; i++) {
      for (let j = i + 1; j < lessons.length; j++) {
        if (titlesSimilar(lessons[i].title, lessons[j].title)) {
          ids.add(lessons[i].id);
          ids.add(lessons[j].id);
        }
      }
    }
    return ids;
  }, [lessons]);
  const filteredCategories = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    return categories.filter((category) => !query || `${category.name} ${category.slug}`.toLowerCase().includes(query));
  }, [categories, searchText]);
  const filteredLessons = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    return lessons.filter((lesson) => {
      const category = categories.find((item) => item.id === lesson.categoryId);
      const source = lesson.contents?.find((item) => item.type === "source")?.content ?? "";
      const matchesQuery = !query || `${lesson.title} ${lesson.slug ?? ""} ${category?.name ?? ""} ${source}`.toLowerCase().includes(query);
      const matchesCategory = categoryFilter === "all" || lesson.categoryId === categoryFilter;
      const matchesStatus = statusFilter === "all" || (statusFilter === "published" ? lesson.isPublished : !lesson.isPublished);
      const matchesDuplicate = !duplicatesOnly || duplicateIds.has(lesson.id);
      return matchesQuery && matchesCategory && matchesStatus && matchesDuplicate;
    });
  }, [lessons, categories, searchText, categoryFilter, statusFilter, duplicatesOnly, duplicateIds]);

  function toggleCompare(id: string) {
    setCompareIds((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      return current.length >= 2 ? [current[1], id] : [...current, id];
    });
  }

  function handleLessonChanged() {
    setCompareIds([]);
    setCompareOpen(false);
    loadData();
  }

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      const [catRes, lesRes] = await Promise.all([
        fetch("/api/categories"),
        fetch("/api/lessons"),
      ]);
      const catData = await catRes.json();
      const lesData = await lesRes.json();
      setCategories(catData.categories || []);
      setLessons(lesData.lessons || []);
    } catch (error) {
      console.error("Failed to load data:", error);
    } finally {
      setLoading(false);
    }
  }

  async function saveCategory(data: FormData) {
    const res = await fetch(data.id ? `/api/categories/${data.id}` : "/api/categories", {
      method: data.id ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    return res.json();
  }

  async function saveLesson(data: FormData) {
    const res = await fetch(data.id ? `/api/lessons/${data.id}` : "/api/lessons", {
      method: data.id ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    return res.json();
  }

  async function deleteCategory(id: string) {
    await fetch(`/api/categories/${id}`, { method: "DELETE" });
    loadData();
  }

  async function deleteLesson(id: string) {
    await fetch(`/api/lessons/${id}`, { method: "DELETE" });
    loadData();
  }

  async function migrateLessons() {
    const source = categories.find((category) => category.id === migrationSourceId);
    const target = categories.find((category) => category.id === migrationTargetId);
    const count = lessons.filter((lesson) => lesson.categoryId === migrationSourceId).length;
    if (!source || !target || source.id === target.id || count === 0) return;
    if (!window.confirm(`Move ${count} lesson(s) from “${source.name}” to “${target.name}”? The lessons and their learner progress will be kept.`)) return;
    setMigrating(true);
    setMigrationNotice("");
    try {
      const response = await fetch("/api/categories/migrate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceCategoryId: source.id, targetCategoryId: target.id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not move lessons");
      setMigrationNotice(`${data.moved} lesson(s) moved from “${source.name}” to “${target.name}”.`);
      await loadData();
    } catch (error) {
      setMigrationNotice(error instanceof Error ? error.message : "Could not move lessons");
    } finally {
      setMigrating(false);
    }
  }

  function handleCategorySubmit(e: React.FormEvent) {
    e.preventDefault();
    saveCategory(formData).then((result) => {
      if (result.error) throw new Error(result.error);
      setFormOpen(false);
      loadData();
    }).catch((error) => window.alert(error instanceof Error ? error.message : "Could not save category"));
  }

  async function handleLessonSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const result = await saveLesson(formData);
      if (result.error) throw new Error(result.error);
      setFormOpen(false);
      await loadData();
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Could not save lesson");
    }
  }

  async function generateEnhancement(lesson: Lesson) {
    setEnhancingId(lesson.id);
    setEnhancement(null);
    setEnhancementError("");
    setEnhancementNotice("");
    try {
      const response = await fetch(`/api/admin/lessons/${lesson.id}/enhance`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not generate an enhancement");
      setEnhancement({ ...data.enhancement, lessonId: lesson.id, lessonTitle: lesson.title, generatorModel: data.generatorModel, reviewModel: data.reviewModel });
    } catch (error) {
      setEnhancementError(error instanceof Error ? error.message : "Could not generate an enhancement");
    } finally {
      setEnhancingId(null);
    }
  }

  async function applyEnhancement() {
    if (!enhancement) return;
    setApplyingEnhancement(true);
    setEnhancementError("");
    try {
      const response = await fetch(`/api/admin/lessons/${enhancement.lessonId}/enhance`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enhancement: { paragraphs: enhancement.paragraphs, keyTakeaways: enhancement.keyTakeaways, quiz: enhancement.quiz, deepDives: enhancement.deepDives, visualSvg: enhancement.visualSvg, headerSvg: enhancement.headerSvg } }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not apply the update");
      setEnhancement(null);
      setEnhancementNotice(`“${enhancement.lessonTitle}” was updated.`);
      await loadData();
    } catch (error) {
      setEnhancementError(error instanceof Error ? error.message : "Could not apply the update");
    } finally {
      setApplyingEnhancement(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between gap-3 h-16 items-center">
            <Link href="/dashboard" aria-label="MindVault home" className="flex min-w-0 items-center gap-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
              <MindVaultBrand />
              <span className="hidden font-bold text-xl text-gray-900 sm:inline">Admin</span>
            </Link>
            <div className="flex shrink-0 items-center gap-2 sm:gap-4">
              <ThemeToggle />
              <button
                onClick={() => router.push("/admin")}
                aria-label="Back to Admin"
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-gray-200 bg-white/70 px-3.5 text-sm font-semibold text-gray-600 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-indigo-300/30 dark:hover:bg-indigo-300/10 dark:hover:text-indigo-200"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Back to Admin</span>
              </button>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Content Management</h1>
            <p className="text-gray-600 mt-1">
              Manage categories and lessons for microlearning
            </p>
          </div>
          <button
            onClick={() => {
              setFormType(activeTab === "categories" ? "category" : "lesson");
              setFormData({});
              setFormOpen(true);
            }}
            className="flex items-center gap-2 px-4 py-3 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add {activeTab === "categories" ? "Category" : "Lesson"}</span>
          </button>
        </div>

        {enhancingId && (() => {
          const enhancingLesson = lessons.find((lesson) => lesson.id === enhancingId);
          const steps = ["Sending lesson to the generator model", "Drafting paragraphs, takeaways and quiz", "Reviewing content with the second model", "Creating header art and illustration", "Almost there, finalising the preview"];
          return (
            <div className="mb-5 overflow-hidden rounded-2xl border border-amber-300 bg-amber-50 shadow-sm dark:border-amber-400/40 dark:bg-amber-500/10" role="status" aria-live="polite">
              <style>{`@keyframes mv-enhance-slide { 0% { transform: translateX(-100%); } 100% { transform: translateX(400%); } }`}</style>
              <div className="flex items-center gap-3 px-4 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white dark:bg-amber-300 dark:text-slate-950">
                  <Sparkles className="h-4 w-4 animate-pulse" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-amber-900 dark:text-amber-100">Enhancing “{enhancingLesson?.title ?? "lesson"}”…</p>
                  <p key={enhancementStep % steps.length} className="text-xs font-medium text-amber-800 dark:text-amber-200">{steps[enhancementStep % steps.length]}</p>
                </div>
                <LoaderCircle className="h-5 w-5 shrink-0 animate-spin text-amber-600 dark:text-amber-300" />
              </div>
              <div className="relative h-1.5 w-full overflow-hidden bg-amber-200 dark:bg-amber-400/20">
                <div className="absolute inset-y-0 left-0 w-1/4 rounded-full bg-gradient-to-r from-amber-300 via-amber-500 to-orange-500" style={{ animation: "mv-enhance-slide 1.6s ease-in-out infinite" }} />
              </div>
            </div>
          );
        })()}
        {enhancementNotice && <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800" role="status">{enhancementNotice}</p>}
        {migrationNotice && <p className={`mb-5 rounded-xl border px-4 py-3 text-sm font-semibold ${migrationNotice.startsWith("Could not") ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`} role={migrationNotice.startsWith("Could not") ? "alert" : "status"}>{migrationNotice}</p>}

        <div className="flex gap-4 mb-6">
          <button
            onClick={() => setActiveTab("categories")}
            className={cn(
              "px-4 py-2 sm:px-6 rounded-xl font-medium transition-all",
              activeTab === "categories"
                ? "bg-indigo-600 text-white shadow-sm"
                : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
            )}
          >
            <LayoutGrid className="w-4 h-4 mr-2" />
            Categories ({categories.length})
          </button>
          <button
            onClick={() => setActiveTab("lessons")}
            className={cn(
              "px-4 py-2 sm:px-6 rounded-xl font-medium transition-all",
              activeTab === "lessons"
                ? "bg-indigo-600 text-white shadow-sm"
                : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
            )}
          >
            <BookOpen className="w-4 h-4 mr-2" />
            Lessons ({lessons.length})
          </button>
        </div>

        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
          <label className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input type="search" value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder={activeTab === "categories" ? "Search categories by name or slug" : "Search lessons by title, category, or source"} aria-label="Search content" className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
          </label>
          {activeTab === "lessons" && <>
            <select aria-label="Filter lessons by category" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-700">
              <option value="all">All categories</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
            <select aria-label="Filter lessons by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-700">
              <option value="all">All statuses</option><option value="published">Published</option><option value="draft">Drafts</option>
            </select>
            <button type="button" onClick={() => setDuplicatesOnly((value) => !value)} aria-pressed={duplicatesOnly} className={`inline-flex items-center gap-2 whitespace-nowrap rounded-xl border px-3 py-2.5 text-sm font-medium ${duplicatesOnly ? "border-amber-400 bg-amber-50 text-amber-800" : "border-gray-200 bg-gray-50 text-gray-700"}`}>
              Possible duplicates ({duplicateIds.size})
            </button>
            <button type="button" onClick={() => setCompareOpen(true)} disabled={compareIds.length !== 2} className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-indigo-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50">
              <GitCompare className="h-4 w-4" /> Compare {compareIds.length}/2
            </button>
          </>}
          <span className="shrink-0 text-sm text-gray-500">{activeTab === "categories" ? `${filteredCategories.length} of ${categories.length} categories` : `${filteredLessons.length} of ${lessons.length} lessons`}</span>
        </div>

        {activeTab === "categories" && <section className="mb-5 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 sm:p-5" aria-labelledby="migration-title">
          <h2 id="migration-title" className="font-bold text-gray-900">Move lessons between categories</h2>
          <p className="mt-1 text-sm text-gray-600">Move every lesson in one category into another. Lesson content and learner progress are preserved.</p>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
            <select aria-label="Category to move lessons from" value={migrationSourceId} onChange={(event) => setMigrationSourceId(event.target.value)} className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm">
              <option value="">Move lessons from…</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name} ({lessons.filter((lesson) => lesson.categoryId === category.id).length})</option>)}
            </select>
            <span className="text-center text-sm font-semibold text-gray-500">to</span>
            <select aria-label="Destination category" value={migrationTargetId} onChange={(event) => setMigrationTargetId(event.target.value)} className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm">
              <option value="">Choose destination…</option>{categories.filter((category) => category.id !== migrationSourceId).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
            <button type="button" onClick={migrateLessons} disabled={migrating || !migrationSourceId || !migrationTargetId || migrationSourceId === migrationTargetId || !lessons.some((lesson) => lesson.categoryId === migrationSourceId)} className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50">{migrating ? "Moving…" : `Move ${lessons.filter((lesson) => lesson.categoryId === migrationSourceId).length} lesson${lessons.filter((lesson) => lesson.categoryId === migrationSourceId).length === 1 ? "" : "s"}`}</button>
          </div>
        </section>}

        {activeTab === "categories" ? (
          <div className="overflow-x-auto rounded-2xl border border-gray-100 bg-white shadow-sm">
            <table className="w-full min-w-[40rem] text-left">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="px-6 py-3 text-sm font-semibold text-gray-600">Name</th>
                  <th className="px-6 py-3 text-sm font-semibold text-gray-600">Slug</th>
                  <th className="px-6 py-3 text-sm font-semibold text-gray-600">Lessons</th>
                  <th className="px-6 py-3 text-sm font-semibold text-gray-600 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredCategories.length === 0 && <tr><td colSpan={4} className="px-6 py-10 text-center text-sm text-gray-500">No categories match these filters.</td></tr>}
                {filteredCategories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 text-sm font-medium">
                          {cat.name.charAt(0).toUpperCase()}
                        </div>
                        <span className="font-medium text-gray-900">{cat.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">{cat.slug}</td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {lessons.filter((l) => l.categoryId === cat.id).length}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => {
                          setFormType("category");
                          setFormData({ id: cat.id, name: cat.name, slug: cat.slug });
                          setFormOpen(true);
                        }}
                        aria-label={`Edit ${cat.name}`}
                        className="text-indigo-600 hover:text-indigo-700 mr-3"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => deleteCategory(cat.id)}
                        className="text-red-500 hover:text-red-700"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-gray-100 bg-white shadow-sm">
            <table className="w-full min-w-[56rem] text-left">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="px-6 py-3 text-sm font-semibold text-gray-600">Title</th>
                  <th className="px-6 py-3 text-sm font-semibold text-gray-600">Category</th>
                  <th className="px-6 py-3 text-sm font-semibold text-gray-600">Source</th>
                  <th className="px-6 py-3 text-sm font-semibold text-gray-600">Read Time</th>
                  <th className="px-6 py-3 text-sm font-semibold text-gray-600">Status</th>
                  <th className="px-6 py-3 text-sm font-semibold text-gray-600 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredLessons.length === 0 && <tr><td colSpan={6} className="px-6 py-10 text-center text-sm text-gray-500">No lessons match these filters.</td></tr>}
                {filteredLessons.map((les) => (
                  <tr key={les.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center text-purple-600 text-sm font-medium">
                          <span>📖</span>
                        </div>
                        <input type="checkbox" checked={compareIds.includes(les.id)} disabled={!compareIds.includes(les.id) && compareIds.length >= 2} onChange={() => toggleCompare(les.id)} aria-label={`Select ${les.title} to compare`} className="h-4 w-4 shrink-0 rounded border-gray-300" />
                        <span className="font-medium text-gray-900">{les.title}</span>
                        {duplicateIds.has(les.id) && <span className="whitespace-nowrap rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">Similar name</span>}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {categories.find((c) => c.id === les.categoryId)?.name || "Uncategorized"}
                    </td>
                    <td className="max-w-xs px-6 py-4 text-sm text-gray-500"><span className={les.contents?.find((item) => item.type === "source") ? "line-clamp-2" : "font-semibold text-amber-700"}>{les.contents?.find((item) => item.type === "source")?.content || "Not set"}</span></td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">{les.estimatedMinutes ?? les.readTime ?? 5} min</td>
                    <td className="whitespace-nowrap px-6 py-4"><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${les.isPublished ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-800"}`}>{les.isPublished ? "Published" : "Draft · review"}</span></td>
                    <td className="whitespace-nowrap px-6 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => setViewingLessonId(les.id)}
                        title="View and edit lesson content"
                        aria-label={`View ${les.title}`}
                        className="mr-2 inline-flex items-center gap-1 rounded-lg px-2 py-2 text-sm font-semibold text-teal-700 hover:bg-teal-50"
                      >
                        <Eye className="h-4 w-4" />
                        <span className="hidden xl:inline">View</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => generateEnhancement(les)}
                        disabled={enhancingId !== null}
                        title="Generate a reviewed content and illustration update"
                        aria-label={`Enhance ${les.title}`}
                        className={`mr-2 inline-flex items-center gap-1 rounded-lg px-2 py-2 text-sm font-semibold disabled:opacity-50 ${enhancingId === les.id ? "bg-amber-500 text-white shadow-sm dark:bg-amber-300 dark:text-slate-950" : "text-amber-700 hover:bg-amber-50"}`}
                      >
                        {enhancingId === les.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                        <span className={enhancingId === les.id ? "inline" : "hidden xl:inline"}>{enhancingId === les.id ? "Enhancing…" : "Enhance"}</span>
                      </button>
                      <button
                        onClick={() => {
                          setFormType("lesson");
                          setFormData({ ...les, readTime: les.estimatedMinutes, source: les.contents?.find((item) => item.type === "source")?.content ?? "" });
                          setFormOpen(true);
                        }}
                        className="mr-2 text-indigo-600 hover:text-indigo-700"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => deleteLesson(les.id)}
                        className="text-red-500 hover:text-red-700"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {viewingLessonId && <LessonViewDialog lessonId={viewingLessonId} onClose={() => setViewingLessonId(null)} onSaved={loadData} />}
        {compareOpen && compareIds.length === 2 && <LessonCompareDialog lessonIds={[compareIds[0], compareIds[1]]} onClose={() => setCompareOpen(false)} onMerged={handleLessonChanged} />}

        {enhancementError && !enhancement && <p className="fixed bottom-4 right-4 z-[60] max-w-lg rounded-xl border border-red-200 bg-white px-4 py-3 text-sm font-semibold text-red-700 shadow-xl" role="alert">{enhancementError}</p>}

        {enhancement && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/65 p-4 backdrop-blur-sm" role="presentation">
            <section role="dialog" aria-modal="true" aria-labelledby="enhancement-title" className="mx-auto my-4 w-full max-w-3xl overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-slate-900">
              <header className="flex items-start justify-between gap-4 border-b border-gray-100 p-5 dark:border-white/10 sm:p-7">
                <div><p className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[.15em] text-violet-700 dark:text-violet-300"><Sparkles className="h-4 w-4" />AI reviewed update</p><h2 id="enhancement-title" className="mt-1 text-2xl font-black text-gray-900 dark:text-white">{enhancement.lessonTitle}</h2><p className="mt-2 text-sm text-gray-500 dark:text-slate-400">Review this refreshed lesson before applying it to the published version.</p></div>
                <button type="button" onClick={() => { setEnhancement(null); setEnhancementError(""); }} aria-label="Close preview" className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 dark:text-slate-300 dark:hover:bg-white/10"><X className="h-5 w-5" /></button>
              </header>
              <div className="max-h-[65vh] space-y-5 overflow-y-auto p-5 sm:p-7">
                {enhancement.headerSvg && <img src={svgDataUrl(enhancement.headerSvg)} alt={`Proposed header art for ${enhancement.lessonTitle}`} className="mx-auto max-h-48 w-full rounded-2xl object-contain" />}
                {enhancement.visualSvg && <img src={svgDataUrl(enhancement.visualSvg)} alt={`Proposed illustration for ${enhancement.lessonTitle}`} className="mx-auto max-h-64 w-full rounded-2xl bg-slate-50 object-contain p-4 dark:bg-white/[0.04]" />}
                {!enhancement.visualSvg && <p className="rounded-xl bg-gray-50 px-4 py-3 text-sm text-gray-600 dark:bg-white/5 dark:text-slate-300">No additional illustration was suggested for this lesson.</p>}
                <div className="space-y-3">{enhancement.paragraphs.map((paragraph, index) => <p key={`${index}-${paragraph}`} className="text-sm leading-7 text-gray-700 dark:text-slate-200">{paragraph}</p>)}</div>
                {enhancement.deepDives.length > 0 && <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 dark:border-sky-300/15 dark:bg-sky-300/[0.06]"><p className="text-xs font-extrabold uppercase tracking-wide text-sky-800 dark:text-sky-200">Learn more sections</p><ul className="mt-2 space-y-2 text-sm text-gray-700 dark:text-slate-200">{enhancement.deepDives.map((item, index) => <li key={`${index}-${item.topic}`}><span className="font-semibold">{item.topic}</span> (paragraph {item.paragraphIndex + 1}): {item.body}</li>)}</ul></div>}
                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-300/15 dark:bg-amber-300/[0.06]"><h3 className="font-bold text-amber-900 dark:text-amber-100">Key takeaways</h3><ul className="mt-2 list-inside list-disc space-y-1 text-sm leading-6 text-gray-700 dark:text-slate-200">{enhancement.keyTakeaways.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul></div>
                <div className="rounded-2xl border border-violet-200 bg-violet-50/70 p-4 dark:border-violet-300/15 dark:bg-violet-300/[0.06]"><p className="text-xs font-extrabold uppercase tracking-wide text-violet-800 dark:text-violet-200">Quiz preview</p><p className="mt-2 font-bold text-gray-900 dark:text-white">{enhancement.quiz.question}</p><ol className="mt-2 list-inside list-[upper-alpha] space-y-1 text-sm text-gray-700 dark:text-slate-200">{enhancement.quiz.options.map((option, index) => <li key={`${index}-${option}`} className={index === enhancement.quiz.correctAnswer ? "font-semibold text-emerald-800 dark:text-emerald-200" : ""}>{option}{index === enhancement.quiz.correctAnswer ? " · correct answer" : ""}</li>)}</ol></div>
                <p className="text-xs text-gray-500 dark:text-slate-400">Drafted by {enhancement.generatorModel} and reviewed by {enhancement.reviewModel}. Applying replaces the lesson text, quiz, highlights, and learn-more sections, and replaces the diagram only when a new one is suggested (an existing diagram that still fits is kept); its title, source, category, and learner progress are retained.</p>
                {enhancementError && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 dark:bg-red-300/10 dark:text-red-200" role="alert">{enhancementError}</p>}
              </div>
              <footer className="flex flex-col-reverse gap-2 border-t border-gray-100 bg-gray-50/70 p-5 dark:border-white/10 dark:bg-black/10 sm:flex-row sm:justify-end sm:p-6"><button type="button" onClick={() => { setEnhancement(null); setEnhancementError(""); }} disabled={applyingEnhancement} className="rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200">Keep existing lesson</button><button type="button" onClick={applyEnhancement} disabled={applyingEnhancement} className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 py-3 text-sm font-bold text-white hover:bg-violet-800 disabled:opacity-50 dark:bg-violet-300 dark:text-slate-950">{applyingEnhancement ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}{applyingEnhancement ? "Applying update…" : "Apply reviewed update"}</button></footer>
            </section>
          </div>
        )}

        {formOpen && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6">
              <h2 className="text-xl font-bold text-gray-900 mb-4">
                {formType === "category" ? (formData.id ? "Edit Category" : "Add Category") : formData.id ? "Edit Lesson" : "Add Lesson"}
              </h2>
              <form
                onSubmit={
                  formType === "category" ? handleCategorySubmit : handleLessonSubmit
                }
                className="space-y-4"
              >
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Title / Name
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name || formData.title || ""}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        [formType === "category" ? "name" : "title"]:
                          e.target.value,
                      })
                    }
                    className="w-full pl-3 pr-3 py-2 rounded-xl border border-gray-200 bg-gray-50 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                  />
                </div>

                {formType === "category" && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Slug
                    </label>
                    <input
                      type="text"
                      value={formData.slug || ""}
                      onChange={(e) =>
                        setFormData({ ...formData, slug: e.target.value })
                      }
                      placeholder="e.g. personal-growth"
                      className="w-full pl-3 pr-3 py-2 rounded-xl border border-gray-200 bg-gray-50 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                    />
                  </div>
                )}

                {formType === "lesson" && (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Slug</label>
                      <input
                        type="text"
                        value={formData.slug || ""}
                        onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                        placeholder="e.g. lesson-title"
                        className="w-full pl-3 pr-3 py-2 rounded-xl border border-gray-200 bg-gray-50 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Source <span className="font-normal text-gray-500">(optional)</span></label>
                      <textarea
                        value={formData.source || ""}
                        onChange={(e) => setFormData({ ...formData, source: e.target.value })}
                        rows={3}
                        maxLength={2000}
                        placeholder="e.g. Book: The Art of War by Sun Tzu, or a source URL"
                        className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                      />
                      <p className="mt-1 text-xs text-gray-500">Add or correct the source shown on this lesson and its dashboard card.</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Category
                      </label>
                      <select
                        value={formData.categoryId || ""}
                        onChange={(e) =>
                          setFormData({ ...formData, categoryId: e.target.value })
                        }
                        className="w-full pl-3 pr-3 py-2 rounded-xl border border-gray-200 bg-gray-50 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                      >
                        <option value="">Select a category</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Read Time (minutes)
                      </label>
                      <input
                        type="number"
                        value={formData.readTime || ""}
                        onChange={(e) =>
                          setFormData({ ...formData, readTime: e.target.value })
                        }
                        className="w-full pl-3 pr-3 py-2 rounded-xl border border-gray-200 bg-gray-50 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                      />
                    </div>
                  </>
                )}

                <div className="flex justify-end gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    className="px-4 py-2 text-gray-600 rounded-xl hover:bg-gray-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700"
                  >
                    Save
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function cn(...classes: (string | boolean | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}
