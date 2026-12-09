"use client";
import { create } from "zustand";
import type { Level } from "@/content/schema";
import { getEngine } from "@/engine/client";
import { lintQuery } from "@/engine/lint";
import type { FriendlyError, ResultSet, SchemaInfo, Verdict } from "@/engine/types";
import type { Viz } from "@/visualizer/types";
import type { Range } from "@/visualizer/types";
import { useProgress } from "./use-progress";
import type { CompletionResult } from "./rules";

export type OutputTab = "visualize" | "results" | "feedback";

interface PlayState {
  levelId: number | null;
  sql: string;
  busy: null | "run" | "check";
  final: ResultSet | null;
  viz: Viz | null;
  ms: number | null;
  error: FriendlyError | null;
  verdict: Verdict | null;
  /** The last run silently matched the expected answer. */
  looksRight: boolean;
  lint: string[];
  tab: OutputTab;
  highlight: Range | null;
  completion: { result: CompletionResult; xpBefore: number } | null;
  /** Bumped on every run, so the visualizer restarts even for identical results. */
  runId: number;

  init: (level: Level, sql: string) => void;
  setSql: (sql: string) => void;
  setTab: (t: OutputTab) => void;
  setHighlight: (r: Range | null) => void;
  run: (level: Level) => Promise<void>;
  submit: (level: Level) => Promise<void>;
  dismissCompletion: () => void;
}

const schemaOf = (level: Level): SchemaInfo => ({
  tables: level.tables.map((t) => ({ name: t.name, columns: t.columns.map((c) => c.name) })),
});

const spec = (level: Level) => ({ solutions: level.solutions, orderMatters: level.orderMatters, checkColumnNames: level.checkColumnNames });

export const usePlay = create<PlayState>((set, get) => ({
  levelId: null,
  sql: "",
  busy: null,
  final: null,
  viz: null,
  ms: null,
  error: null,
  verdict: null,
  looksRight: false,
  lint: [],
  tab: "visualize",
  highlight: null,
  completion: null,
  runId: 0,

  init(level, sql) {
    getEngine().setLevel(`level-${level.id}`, level.tables);
    set({
      levelId: level.id,
      sql,
      busy: null,
      final: null,
      viz: null,
      ms: null,
      error: null,
      verdict: null,
      looksRight: false,
      lint: [],
      tab: "visualize",
      highlight: null,
      completion: null,
    });
  },
  setSql(sql) {
    set({ sql, looksRight: false });
    const id = get().levelId;
    if (id !== null) useProgress.getState().saveQuery(id, sql);
  },
  setTab: (tab) => set({ tab }),
  setHighlight: (highlight) => set({ highlight }),

  async run(level) {
    const sql = get().sql;
    if (get().busy) return;
    set({ busy: "run", error: null, lint: lintQuery(sql, schemaOf(level)) });
    const engine = getEngine();
    const t0 = performance.now();
    const out = await engine.visualize(sql);
    if (!out.ok) {
      set({ busy: null, error: out.error, final: null, viz: null, highlight: null, looksRight: false });
      return;
    }
    const tab = get().tab === "feedback" ? "visualize" : get().tab;
    set({ final: out.final, viz: out.viz, ms: Math.round(performance.now() - t0), tab, runId: get().runId + 1 });
    // Silent check (doesn't count as an attempt) so we can nudge the learner to submit.
    const check = await engine.check(sql, spec(level));
    set({ busy: null, looksRight: check.ok && check.verdict.pass });
  },

  async submit(level) {
    const sql = get().sql;
    if (get().busy) return;
    set({ busy: "check", error: null });
    const progress = useProgress.getState();
    const out = await getEngine().check(sql, spec(level));
    if (!out.ok) {
      progress.recordAttempt(level.id, sql);
      set({ busy: null, error: out.error, verdict: null, tab: "feedback" });
      return;
    }
    const already = progress.level(level.id)?.completed;
    if (!already || !out.verdict.pass) progress.recordAttempt(level.id, sql);
    let completion: PlayState["completion"] = null;
    if (out.verdict.pass) {
      const xpBefore = useProgress.getState().state.xp;
      completion = { result: useProgress.getState().complete(level.id, level.xp), xpBefore };
    }
    set({ busy: null, verdict: out.verdict, final: out.run, tab: "feedback", completion, looksRight: out.verdict.pass });
  },

  dismissCompletion: () => set({ completion: null }),
}));
