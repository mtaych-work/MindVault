"use client";

import { useEffect, useState } from "react";
import { GitMerge, Pencil, X, LoaderCircle } from "lucide-react";
import { svgDataUrl } from "@/lib/presentation";
import { DEEP_DIVE_CONTENT_TYPE, parseDeepDiveContent, type DeepDive } from "@/lib/deep-dives";
import LearnMore from "@/components/LearnMore";

type Quiz = { question: string; options: string[]; correctAnswer: number };
type RawContent = { type: string; content: string };
type LessonDetail = { id: string; title: string; estimatedMinutes?: number; category?: { name: string }; contents?: RawContent[] };
type Parsed = { source: string; paragraphs: string[]; takeaways: string[]; quiz: Quiz | null; visual: string | null; deepDives: DeepDive[] };

export function parseLessonContents(contents: RawContent[] = []): Parsed {
  const parsed: Parsed = { source: "", paragraphs: [], takeaways: [], quiz: null, visual: null, deepDives: [] };
  for (const item of contents) {
    if (item.type === "source") parsed.source = item.content;
    else if (item.type === "text") parsed.paragraphs.push(item.content);
    else if (item.type === "visual") parsed.visual = item.content;
    else if (item.type === DEEP_DIVE_CONTENT_TYPE) {
      const dive = parseDeepDiveContent(item.content);
      if (dive) parsed.deepDives.push(dive);
    }
    else if (item.type === "takeaways") parsed.takeaways = safeParse<string[]>(item.content, []);
    else if (item.type === "quiz") parsed.quiz = safeParse<Quiz | null>(item.content, null);
  }
  return parsed;
}

function safeParse<T>(value: string, fallback: T): T {
  try { return JSON.parse(value) as T; } catch { return fallback; }
}

async function fetchLesson(id: string): Promise<LessonDetail> {
  const response = await fetch(`/api/lessons/${id}`);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Could not load the lesson");
  return data.lesson as LessonDetail;
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
      {children}
    </section>
  );
}

function LessonBody({ parsed }: { parsed: Parsed }) {
  return (
    <div className="space-y-5 text-sm text-slate-700">
      {parsed.visual && <img src={svgDataUrl(parsed.visual)} alt="Lesson visual" className="max-h-64 w-full rounded-xl border border-slate-200 bg-white object-contain p-2" />}
      <Panel title="Teaching text">
        {parsed.paragraphs.length ? parsed.paragraphs.map((p, i) => (
          <div key={i}>
            <p className="leading-relaxed">{p}</p>
            <LearnMore items={parsed.deepDives.filter((dive) => dive.paragraphIndex === i)} />
          </div>
        )) : <p className="text-slate-400">No teaching text.</p>}
      </Panel>
      <Panel title="Key takeaways">
        {parsed.takeaways.length ? <ul className="list-disc space-y-1 pl-5">{parsed.takeaways.map((t, i) => <li key={i}>{t}</li>)}</ul> : <p className="text-slate-400">No takeaways.</p>}
      </Panel>
      <Panel title="Quiz">
        {parsed.quiz ? (
          <div className="space-y-2">
            <p className="font-medium">{parsed.quiz.question}</p>
            <ol className="list-decimal space-y-1 pl-5">
              {parsed.quiz.options.map((o, i) => <li key={i} className={i === parsed.quiz?.correctAnswer ? "font-semibold text-teal-700" : ""}>{o}</li>)}
            </ol>
          </div>
        ) : <p className="text-slate-400">No quiz.</p>}
      </Panel>
      {parsed.source && (
        <Panel title="Source">
          <p className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-xs">{parsed.source}</p>
        </Panel>
      )}
    </div>
  );
}

function Shell({ title, onClose, children, footer }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <h2 className="truncate text-lg font-semibold text-slate-900">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function LessonViewDialog({ lessonId, onClose, onSaved }: { lessonId: string; onClose: () => void; onSaved: () => void }) {
  const [lesson, setLesson] = useState<LessonDetail | null>(null);
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ paragraphs: "", takeaways: "", quizOn: false, question: "", options: "", correct: 0, visual: "" });

  useEffect(() => {
    fetchLesson(lessonId).then((data) => {
      const p = parseLessonContents(data.contents);
      setLesson(data);
      setParsed(p);
      setForm({
        paragraphs: p.paragraphs.join("\n\n"),
        takeaways: p.takeaways.join("\n"),
        quizOn: Boolean(p.quiz),
        question: p.quiz?.question ?? "",
        options: p.quiz?.options.join("\n") ?? "",
        correct: p.quiz?.correctAnswer ?? 0,
        visual: p.visual ?? "",
      });
    }).catch((err: Error) => setError(err.message));
  }, [lessonId]);

  async function save() {
    setSaving(true);
    setError("");
    const options = form.options.split("\n").map((o) => o.trim()).filter(Boolean);
    const body = {
      paragraphs: form.paragraphs.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean),
      keyTakeaways: form.takeaways.split("\n").map((t) => t.trim()).filter(Boolean),
      quiz: form.quizOn ? { question: form.question.trim(), options, correctAnswer: form.correct } : null,
      visualSvg: form.visual.trim() ? form.visual.trim() : null,
    };
    try {
      const response = await fetch(`/api/admin/lessons/${lessonId}/content`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save");
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }

  const field = "w-full rounded-lg border border-slate-300 p-2 text-sm focus:border-teal-600 focus:outline-none";
  const title = lesson ? lesson.title : "Lesson";

  if (editing) {
    return (
      <Shell title={`Edit: ${title}`} onClose={onClose} footer={
        <>
          <button type="button" onClick={() => setEditing(false)} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100">Cancel</button>
          <button type="button" onClick={save} disabled={saving} className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">{saving ? "Saving…" : "Save changes"}</button>
        </>
      }>
        <div className="space-y-4 text-sm">
          {error && <p className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
          <label className="block space-y-1"><span className="font-medium">Teaching text <span className="font-normal text-slate-500">(separate paragraphs with a blank line)</span></span>
            <textarea rows={8} className={field} value={form.paragraphs} onChange={(e) => setForm({ ...form, paragraphs: e.target.value })} /></label>
          <label className="block space-y-1"><span className="font-medium">Key takeaways <span className="font-normal text-slate-500">(one per line)</span></span>
            <textarea rows={4} className={field} value={form.takeaways} onChange={(e) => setForm({ ...form, takeaways: e.target.value })} /></label>
          <div className="space-y-2 rounded-xl border border-slate-200 p-3">
            <label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={form.quizOn} onChange={(e) => setForm({ ...form, quizOn: e.target.checked })} /> Include quiz</label>
            {form.quizOn && (
              <>
                <input className={field} placeholder="Question" value={form.question} onChange={(e) => setForm({ ...form, question: e.target.value })} />
                <textarea rows={4} className={field} placeholder="Options, one per line" value={form.options} onChange={(e) => setForm({ ...form, options: e.target.value })} />
                <label className="block space-y-1"><span>Correct option number (1 = first line)</span>
                  <input type="number" min={1} className={field} value={form.correct + 1} onChange={(e) => setForm({ ...form, correct: Math.max(0, Number(e.target.value) - 1) })} /></label>
              </>
            )}
          </div>
          <label className="block space-y-1"><span className="font-medium">Visual (SVG) <span className="font-normal text-slate-500">(leave empty to remove)</span></span>
            <textarea rows={5} className={`${field} font-mono text-xs`} value={form.visual} onChange={(e) => setForm({ ...form, visual: e.target.value })} /></label>
        </div>
      </Shell>
    );
  }

  return (
    <Shell title={title} onClose={onClose} footer={
      <>
        <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100">Close</button>
        <button type="button" onClick={() => setEditing(true)} disabled={!parsed} className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"><Pencil className="h-4 w-4" /> Edit content</button>
      </>
    }>
      {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {!parsed && !error && <LoaderCircle className="mx-auto h-6 w-6 animate-spin text-slate-400" />}
      {parsed && <LessonBody parsed={parsed} />}
    </Shell>
  );
}

export function LessonCompareDialog({ lessonIds, onClose, onMerged }: { lessonIds: [string, string]; onClose: () => void; onMerged: () => void }) {
  const [items, setItems] = useState<{ id: string; title: string; parsed: Parsed }[] | null>(null);
  const idsKey = lessonIds.join("|");
  const [error, setError] = useState("");
  const [merging, setMerging] = useState(false);

  useEffect(() => {
    const ids = idsKey.split("|");
    Promise.all(ids.map(fetchLesson))
      .then((data) => setItems(data.map((d) => ({ id: d.id, title: d.title, parsed: parseLessonContents(d.contents) }))))
      .catch((err: Error) => setError(err.message));
  }, [idsKey]);

  async function merge(keepId: string, removeId: string) {
    const keep = items?.find((i) => i.id === keepId)?.title ?? "";
    const remove = items?.find((i) => i.id === removeId)?.title ?? "";
    if (!window.confirm(`Keep "${keep}" and delete "${remove}"? Progress and quiz attempts will move to the kept lesson. This cannot be undone.`)) return;
    setMerging(true);
    setError("");
    try {
      const response = await fetch("/api/admin/lessons/merge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ keepId, removeId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not merge");
      onMerged();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not merge");
    } finally {
      setMerging(false);
    }
  }

  const [a, b] = items ?? [];
  return (
    <Shell title="Compare lessons" onClose={onClose} footer={a && b ? (
      <>
        <button type="button" disabled={merging} onClick={() => merge(a.id, b.id)} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"><GitMerge className="h-4 w-4" /> Keep left, merge right</button>
        <button type="button" disabled={merging} onClick={() => merge(b.id, a.id)} className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"><GitMerge className="h-4 w-4" /> Keep right, merge left</button>
      </>
    ) : undefined}>
      {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {!items && !error && <LoaderCircle className="mx-auto h-6 w-6 animate-spin text-slate-400" />}
      {items && (
        <div className="grid gap-6 md:grid-cols-2">
          {items.map((item) => (
            <div key={item.id} className="min-w-0 space-y-3">
              <h3 className="border-b border-slate-200 pb-2 font-semibold text-slate-900">{item.title}</h3>
              <LessonBody parsed={item.parsed} />
            </div>
          ))}
        </div>
      )}
    </Shell>
  );
}
