"use client";

import { useEffect, useState } from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";

export const savedLessonsEvent = "mindvault:saved-lessons-changed";

function storageKey(userId: string) {
  return `mindvault:saved-lessons:${userId}`;
}

export function readSavedLessonIds(userId: string): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(storageKey(userId)) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export default function SaveLessonButton({ userId, lessonId, className }: { userId: string; lessonId: string; className?: string }) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const sync = () => setSaved(readSavedLessonIds(userId).includes(lessonId));
    sync();
    window.addEventListener(savedLessonsEvent, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(savedLessonsEvent, sync);
      window.removeEventListener("storage", sync);
    };
  }, [lessonId, userId]);

  function toggleSaved() {
    const ids = readSavedLessonIds(userId);
    const next = saved ? ids.filter((id) => id !== lessonId) : Array.from(new Set(ids.concat(lessonId)));
    try {
      localStorage.setItem(storageKey(userId), JSON.stringify(next));
      setSaved(!saved);
      window.dispatchEvent(new Event(savedLessonsEvent));
    } catch {
      // The visual state stays unchanged if browser storage is unavailable.
    }
  }

  return (
    <button
      type="button"
      onClick={toggleSaved}
      aria-pressed={saved}
      aria-label={saved ? "Remove lesson from saved lessons" : "Save lesson for later"}
      title={saved ? "Saved · click to remove" : "Save for later"}
      className={className ?? `absolute bottom-3 left-3 z-20 inline-flex h-9 items-center gap-2 rounded-full px-3 text-xs font-bold shadow-lg ring-1 ring-black/5 transition hover:scale-105 ${saved ? "bg-teal-700 text-white dark:bg-teal-300 dark:text-slate-950" : "bg-white/95 text-slate-700 backdrop-blur hover:bg-white dark:bg-slate-950/85 dark:text-white dark:hover:bg-slate-950"}`}
    >
      {saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
      {saved ? "Saved" : "Save"}
    </button>
  );
}
