"use client";
import { useEffect } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

interface LearnState {
  /** Lesson slug -> the task numbers (0-based) the learner has passed. */
  done: Record<string, number[]>;
  completeTask: (lesson: string, task: number) => void;
}

/**
 * Learn progress, kept apart from problem progress so lessons never count towards "N / 50 solved".
 * Hydration is manual (`persist.rehydrate()` after mount) so server and client first renders agree.
 */
export const useLearn = create<LearnState>()(
  persist(
    (set) => ({
      done: {},
      completeTask: (lesson, task) =>
        set((s) => {
          const have = s.done[lesson] ?? [];
          return have.includes(task)
            ? s
            : { done: { ...s.done, [lesson]: [...have, task].sort() } };
        }),
    }),
    {
      name: "sqlempire:learn",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => ({ done: s.done }),
    },
  ),
);

/** A lesson is finished when every one of its tasks has been passed. */
export const isLessonDone = (done: Record<string, number[]>, slug: string, tasks: number) =>
  (done[slug]?.length ?? 0) >= tasks;

/** Load saved lesson progress after mount. Call it in any component that reads `useLearn`. */
export function useLearnHydration() {
  useEffect(() => {
    void useLearn.persist.rehydrate();
  }, []);
}
