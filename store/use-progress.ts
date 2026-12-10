"use client";
import { useEffect } from "react";
import { create } from "zustand";
import { LocalProgressStore } from "./local-store";
import { blankProgress, MAX_HINTS, markSolved, withTaskDone } from "./rules";
import {
  emptyProgress,
  type ProblemProgress,
  type ProgressState,
  type ProgressStore,
} from "./types";

interface ProgressStoreState {
  state: ProgressState;
  hydrated: boolean;
  degradedReason?: string;
  backend: ProgressStore | null;
  hydrate: (backend?: ProgressStore) => Promise<void>;
  problem: (slug: string) => ProblemProgress | undefined;
  saveQuery: (slug: string, query: string) => void;
  revealHint: (slug: string, count: number) => void;
  recordAttempt: (slug: string, query: string) => void;
  /** Returns true the first time a problem is solved. */
  solve: (slug: string) => boolean;
  /** Record a passed lesson task. */
  completeTask: (lesson: string, task: number) => void;
  setSettings: (s: Partial<ProgressState["settings"]>) => void;
  reset: () => Promise<void>;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;

export const useProgress = create<ProgressStoreState>((set, get) => {
  /** Persist (debounced) after every change. */
  const commit = (next: ProgressState, immediate = false) => {
    set({ state: next });
    const backend = get().backend;
    if (!backend) return;
    const write = async () => {
      await backend.save(get().state);
      if (backend.degradedReason !== get().degradedReason)
        set({ degradedReason: backend.degradedReason });
    };
    if (saveTimer) clearTimeout(saveTimer);
    if (immediate) void write();
    else saveTimer = setTimeout(() => void write(), 400);
  };
  const update = (slug: string, fn: (p: ProblemProgress) => ProblemProgress, immediate = false) => {
    const s = get().state;
    commit(
      { ...s, problems: { ...s.problems, [slug]: fn(s.problems[slug] ?? blankProgress()) } },
      immediate,
    );
  };

  return {
    state: emptyProgress(),
    hydrated: false,
    backend: null,
    async hydrate(backend) {
      if (get().hydrated) return;
      const b = backend ?? new LocalProgressStore();
      const state = await b.load();
      set({ state, backend: b, hydrated: true, degradedReason: b.degradedReason });
    },
    problem: (slug) => get().state.problems[slug],
    saveQuery: (slug, query) => update(slug, (p) => ({ ...p, lastQuery: query.slice(0, 10_000) })),
    revealHint: (slug, count) =>
      update(slug, (p) => ({ ...p, hintsUsed: Math.max(p.hintsUsed, Math.min(MAX_HINTS, count)) })),
    recordAttempt: (slug, query) =>
      update(slug, (p) => ({
        ...p,
        attempts: p.solved ? p.attempts : p.attempts + 1,
        lastQuery: query,
      })),
    solve: (slug) => {
      const s = get().state;
      const { problem, firstSolve } = markSolved(s.problems[slug]);
      commit({ ...s, problems: { ...s.problems, [slug]: problem } }, true);
      return firstSolve;
    },
    completeTask: (lesson, task) => {
      const s = get().state;
      const lessons = withTaskDone(s.lessons, lesson, task);
      if (lessons !== s.lessons) commit({ ...s, lessons }, true);
    },
    setSettings: (patch) =>
      commit({ ...get().state, settings: { ...get().state.settings, ...patch } }, true),
    async reset() {
      await get().backend?.clear();
      set({ state: emptyProgress() });
    },
  };
});

/** Load saved progress (problems and lessons) after mount. Call it in any component that reads it. */
export function useHydrateProgress() {
  const hydrate = useProgress((s) => s.hydrate);
  useEffect(() => {
    void hydrate();
  }, [hydrate]);
}
