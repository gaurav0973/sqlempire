"use client";
import { create } from "zustand";
import type { Problem } from "@/content/schema";
import { getEngine } from "@/engine/client";
import { lintQuery } from "@/engine/lint";
import type { FriendlyError, ResultSet, SchemaInfo, Verdict } from "@/engine/types";
import type { Viz } from "@/visualizer/types";
import type { Range } from "@/visualizer/types";
import { useProgress } from "./use-progress";

export type OutputTab = "visualize" | "results" | "feedback";

/**
 * What the store needs from a problem. A Learn lesson supplies the same shape (with a slug that starts
 * with "learn:"), so one store drives both.
 */
export type Playable = Pick<
  Problem,
  "slug" | "tables" | "kind" | "checkQuery" | "solutions" | "orderMatters" | "checkColumnNames"
>;

/** Lesson queries are not saved as problem progress. */
export const isLessonSlug = (slug: string) => slug.startsWith("learn:");

interface PlayState {
  slug: string | null;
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
  /** Set right after a correct submission; `first` is true on the first solve. */
  solved: { first: boolean } | null;
  /** Bumped on every run, so the visualizer restarts even for identical results. */
  runId: number;
  /** Live preview: why the picture is not following the editor right now (half-typed SQL, etc.). */
  previewNote: string | null;

  init: (problem: Playable, sql: string) => void;
  setSql: (sql: string) => void;
  setTab: (t: OutputTab) => void;
  setHighlight: (r: Range | null) => void;
  run: (problem: Playable) => Promise<void>;
  /** Re-draw the visualization for the current SQL without checking it. Keeps the last good picture. */
  preview: () => Promise<void>;
  submit: (problem: Playable) => Promise<void>;
  dismissSolved: () => void;
}

const schemaOf = (p: Playable): SchemaInfo => ({
  tables: p.tables.map((t) => ({ name: t.name, columns: t.columns.map((c) => c.name) })),
});

const spec = (p: Playable) => ({
  solutions: p.solutions,
  orderMatters: p.orderMatters,
  checkColumnNames: p.checkColumnNames,
});

let previewSeq = 0;

export const usePlay = create<PlayState>((set, get) => ({
  slug: null,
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
  solved: null,
  runId: 0,
  previewNote: null,

  init(problem, sql) {
    getEngine().setLevel(
      `problem-${problem.slug}`,
      problem.tables,
      problem.kind === "mutation"
        ? { kind: "mutation", checkQuery: problem.checkQuery! }
        : { kind: "query" },
    );
    set({
      slug: problem.slug,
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
      solved: null,
      previewNote: null,
    });
  },
  setSql(sql) {
    set({ sql, looksRight: false });
    const slug = get().slug;
    if (slug !== null && !isLessonSlug(slug)) useProgress.getState().saveQuery(slug, sql);
  },
  setTab: (tab) => set({ tab }),
  setHighlight: (highlight) => set({ highlight }),

  async preview() {
    const sql = get().sql;
    const seq = ++previewSeq;
    if (!sql.trim()) {
      set({ previewNote: "Write a query to see it run." });
      return;
    }
    const out = await getEngine().visualize(sql);
    // Typing continued while the engine worked: this answer is already stale.
    if (seq !== previewSeq) return;
    if (!out.ok) set({ previewNote: out.error.title });
    else if (!out.viz.supported) set({ previewNote: out.viz.reason });
    else set({ viz: out.viz, final: out.final, previewNote: null, error: null });
  },

  async run(problem) {
    const sql = get().sql;
    if (get().busy) return;
    set({ busy: "run", error: null, lint: lintQuery(sql, schemaOf(problem)) });
    const engine = getEngine();
    const t0 = performance.now();
    const out = await engine.visualize(sql);
    if (!out.ok) {
      set({
        busy: null,
        error: out.error,
        final: null,
        viz: null,
        highlight: null,
        looksRight: false,
      });
      return;
    }
    const tab = get().tab === "feedback" ? "visualize" : get().tab;
    set({
      final: out.final,
      viz: out.viz,
      ms: Math.round(performance.now() - t0),
      tab,
      runId: get().runId + 1,
    });
    // Silent check (doesn't count as an attempt) so we can nudge the learner to submit.
    const check = await engine.check(sql, spec(problem));
    set({ busy: null, looksRight: check.ok && check.verdict.pass });
  },

  async submit(problem) {
    const sql = get().sql;
    if (get().busy) return;
    set({ busy: "check", error: null });
    const progress = useProgress.getState();
    const out = await getEngine().check(sql, spec(problem));
    if (!out.ok) {
      progress.recordAttempt(problem.slug, sql);
      set({ busy: null, error: out.error, verdict: null, tab: "feedback" });
      return;
    }
    const already = progress.problem(problem.slug)?.solved;
    if (!already || !out.verdict.pass) progress.recordAttempt(problem.slug, sql);
    const solved = out.verdict.pass ? { first: useProgress.getState().solve(problem.slug) } : null;
    set({
      busy: null,
      verdict: out.verdict,
      final: out.run,
      tab: "feedback",
      solved,
      looksRight: out.verdict.pass,
    });
  },

  dismissSolved: () => set({ solved: null }),
}));
