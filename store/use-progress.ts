"use client";
import { create } from "zustand";
import { LocalProgressStore } from "./local-store";
import { completeLevel, touchStreak, type CompletionResult } from "./rules";
import { emptyProgress, type LevelProgress, type ProgressState, type ProgressStore } from "./types";

interface ProgressStoreState {
  state: ProgressState;
  hydrated: boolean;
  degradedReason?: string;
  backend: ProgressStore | null;
  hydrate: (backend?: ProgressStore) => Promise<void>;
  level: (id: number) => LevelProgress | undefined;
  saveQuery: (id: number, query: string) => void;
  revealHint: (id: number, count: number) => void;
  recordAttempt: (id: number, query: string) => void;
  complete: (id: number, xp: number) => CompletionResult;
  setJumpAhead: (on: boolean) => void;
  setSettings: (s: Partial<ProgressState["settings"]>) => void;
  reset: () => Promise<void>;
}

const blank = (): LevelProgress => ({ completed: false, stars: 0, hintsUsed: 0, attempts: 0, xpAwarded: 0 });

let saveTimer: ReturnType<typeof setTimeout> | null = null;

export const useProgress = create<ProgressStoreState>((set, get) => {
  /** Persist (debounced) after every change. */
  const commit = (next: ProgressState, immediate = false) => {
    set({ state: next });
    const backend = get().backend;
    if (!backend) return;
    const write = async () => {
      await backend.save(get().state);
      if (backend.degradedReason !== get().degradedReason) set({ degradedReason: backend.degradedReason });
    };
    if (saveTimer) clearTimeout(saveTimer);
    if (immediate) void write();
    else saveTimer = setTimeout(() => void write(), 400);
  };
  const updateLevel = (id: number, fn: (l: LevelProgress) => LevelProgress, extra?: Partial<ProgressState>, immediate = false) => {
    const s = get().state;
    const key = String(id);
    commit({ ...s, ...extra, levels: { ...s.levels, [key]: fn(s.levels[key] ?? blank()) } }, immediate);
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
    level: (id) => get().state.levels[String(id)],
    saveQuery: (id, query) => updateLevel(id, (l) => ({ ...l, lastQuery: query.slice(0, 10_000) })),
    revealHint: (id, count) => updateLevel(id, (l) => ({ ...l, hintsUsed: Math.max(l.hintsUsed, Math.min(3, count)) })),
    recordAttempt: (id, query) => {
      const s = get().state;
      updateLevel(
        id,
        (l) => ({ ...l, attempts: l.completed ? l.attempts : l.attempts + 1, lastQuery: query }),
        { streak: touchStreak(s.streak) },
      );
    },
    complete: (id, xp) => {
      const s = get().state;
      const result = completeLevel(s.levels[String(id)], xp);
      commit(
        { ...s, xp: s.xp + result.xpGained, streak: touchStreak(s.streak), levels: { ...s.levels, [String(id)]: result.level } },
        true,
      );
      return result;
    },
    setJumpAhead: (on) => commit({ ...get().state, jumpAhead: on }, true),
    setSettings: (patch) => commit({ ...get().state, settings: { ...get().state.settings, ...patch } }, true),
    async reset() {
      await get().backend?.clear();
      set({ state: emptyProgress() });
    },
  };
});
