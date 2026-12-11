"use client";
import { create } from "zustand";
import type { PublicProblem } from "@/content/schema";
import { tableColumns } from "@/content/tables";
import { getEngine } from "@/engine/client";
import { lintQuery } from "@/engine/lint";
import type { FriendlyError, ResultSet, SchemaInfo, Verdict } from "@/engine/types";
import type { Range, Viz } from "@/visualizer/types";
import type { Checker } from "./checker";
import type { PlaySink } from "./sinks";

/**
 * What the store needs from a problem. A Learn lesson supplies the same shape, so one store drives both.
 * `slug` only identifies the page in the store; `check` asks the server whether a query is right (the
 * browser never has the solutions, see store/checker.ts); and the `sink` decides what happens to the
 * results (see store/sinks.ts). Nothing here depends on whether it is a problem or a lesson.
 */
export type Playable = Pick<PublicProblem, "slug" | "tables" | "kind" | "checkQuery"> & {
  check?: Checker;
  sink?: PlaySink;
};

interface PlayState {
  slug: string | null;
  /** Where the editor text is saved: set by `init`, absent for lessons. */
  saveQuery: ((sql: string) => void) | null;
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
  highlight: Range | null;
  /** Set right after a correct submission; `first` is true on the first solve. */
  solved: { first: boolean } | null;
  /** Bumped on every run, so the visualizer restarts even for identical results. */
  runId: number;
  /** Live preview: why the picture is not following the editor right now (half-typed SQL, etc.). */
  previewNote: string | null;

  init: (problem: Playable, sql: string) => void;
  setSql: (sql: string) => void;
  setHighlight: (r: Range | null) => void;
  run: (problem: Playable) => Promise<void>;
  /** Re-draw the visualization for the current SQL without checking it. Keeps the last good picture. */
  preview: () => Promise<void>;
  submit: (problem: Playable) => Promise<void>;
  dismissSolved: () => void;
}

const schemaOf = (p: Playable): SchemaInfo => ({
  tables: tableColumns(p.tables),
});

let previewSeq = 0;

export const usePlay = create<PlayState>((set, get) => ({
  slug: null,
  saveQuery: null,
  sql: "",
  busy: null,
  final: null,
  viz: null,
  ms: null,
  error: null,
  verdict: null,
  looksRight: false,
  lint: [],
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
      saveQuery: problem.sink?.saveQuery ?? null,
      sql,
      busy: null,
      final: null,
      viz: null,
      ms: null,
      error: null,
      verdict: null,
      looksRight: false,
      lint: [],
      highlight: null,
      solved: null,
      previewNote: null,
    });
  },
  setSql(sql) {
    set({ sql, looksRight: false });
    get().saveQuery?.(sql);
  },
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
    set({
      busy: null,
      final: out.final,
      viz: out.viz,
      ms: Math.round(performance.now() - t0),
      runId: get().runId + 1,
    });
    // Quiet check on the server (saves nothing) so we can nudge the learner to submit. The run is already
    // on screen; the nudge appears when the answer comes back, unless the query has changed meanwhile.
    if (!problem.check) return;
    const check = await problem.check(sql, false);
    if (get().sql === sql && get().slug === problem.slug)
      set({ looksRight: check.ok && check.verdict.pass });
  },

  async submit(problem) {
    const sql = get().sql;
    if (get().busy || !problem.check) return;
    set({ busy: "check", error: null });
    const out = await problem.check(sql, true);
    if (!out.ok) {
      // A query that could not run still counts as an attempt; a check that never reached the server does not.
      if (!("unchecked" in out)) problem.sink?.submitted({ error: true, pass: false });
      set({ busy: null, error: out.error, verdict: null });
      return;
    }
    const solved = problem.sink?.submitted({ error: false, pass: out.verdict.pass }) ?? null;
    set({
      busy: null,
      verdict: out.verdict,
      final: out.run,
      solved,
      looksRight: out.verdict.pass,
    });
  },

  dismissSolved: () => set({ solved: null }),
}));
