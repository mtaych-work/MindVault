"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Edit3, BookOpen, LayoutGrid } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";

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

export default function ContentPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [activeTab, setActiveTab] = useState("categories");
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [formType, setFormType] = useState<"category" | "lesson">("category");
  const [formData, setFormData] = useState<FormData>({});
  const router = useRouter();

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
    const res = await fetch("/api/categories", {
      method: "POST",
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

  function handleCategorySubmit(e: React.FormEvent) {
    e.preventDefault();
    saveCategory(formData).then(() => {
      setFormOpen(false);
      loadData();
    });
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
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-2">
              <span className="text-2xl">🧠</span>
              <span className="font-bold text-xl text-gray-900">MindVault Admin</span>
            </div>
            <div className="flex items-center gap-4">
              <ThemeToggle />
              <button
                onClick={() => router.push("/admin")}
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-indigo-600"
              >
                ← Back to Admin
              </button>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8 flex items-center justify-between">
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

        <div className="flex gap-4 mb-6">
          <button
            onClick={() => setActiveTab("categories")}
            className={cn(
              "px-6 py-2 rounded-xl font-medium transition-all",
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
              "px-6 py-2 rounded-xl font-medium transition-all",
              activeTab === "lessons"
                ? "bg-indigo-600 text-white shadow-sm"
                : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
            )}
          >
            <BookOpen className="w-4 h-4 mr-2" />
            Lessons ({lessons.length})
          </button>
        </div>

        {activeTab === "categories" ? (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="px-6 py-3 text-sm font-semibold text-gray-600">Name</th>
                  <th className="px-6 py-3 text-sm font-semibold text-gray-600">Slug</th>
                  <th className="px-6 py-3 text-sm font-semibold text-gray-600">Lessons</th>
                  <th className="px-6 py-3 text-sm font-semibold text-gray-600 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {categories.map((cat) => (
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
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <table className="w-full text-left">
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
                {lessons.map((les) => (
                  <tr key={les.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center text-purple-600 text-sm font-medium">
                          <span>📖</span>
                        </div>
                        <span className="font-medium text-gray-900">{les.title}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {categories.find((c) => c.id === les.categoryId)?.name || "Uncategorized"}
                    </td>
                    <td className="max-w-xs px-6 py-4 text-sm text-gray-500"><span className={les.contents?.find((item) => item.type === "source") ? "line-clamp-2" : "font-semibold text-amber-700"}>{les.contents?.find((item) => item.type === "source")?.content || "Not set"}</span></td>
                    <td className="px-6 py-4 text-sm text-gray-500">{les.estimatedMinutes ?? les.readTime ?? 5} min</td>
                    <td className="px-6 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${les.isPublished ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-800"}`}>{les.isPublished ? "Published" : "Draft · review"}</span></td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => {
                          setFormType("lesson");
                          setFormData({ ...les, readTime: les.estimatedMinutes, source: les.contents?.find((item) => item.type === "source")?.content ?? "" });
                          setFormOpen(true);
                        }}
                        className="text-indigo-600 hover:text-indigo-700 mr-2"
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

        {formOpen && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
              <h2 className="text-xl font-bold text-gray-900 mb-4">
                {formType === "category" ? "Add Category" : formData.id ? "Edit Lesson" : "Add Lesson"}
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
