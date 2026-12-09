"use client";
import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import type { Level, LevelSummary } from "@/content/schema";
import { getEngine } from "@/engine/client";
import type { FriendlyError } from "@/engine/types";
import { useProgress } from "@/store/use-progress";
import type { CompletionResult } from "@/store/rules";
import type { Viz } from "@/visualizer/types";
import { useReducedMotionPref } from "../use-reduced-motion";
import { Button, ButtonLink } from "../primitives";
import { Cell } from "../cell";
import { Check, ChevronRight, Play, Sparkles } from "../icons";
import { ErrorCard } from "../error-card";
import { Stars } from "../stars";

const Player = dynamic(() => import("@/visualizer/components/player").then((m) => m.Player), {
  ssr: false,
  loading: () => <div className="h-48 animate-pulse rounded-lg bg-surface-2" />,
});

export function Tutorial({ level, next }: { level: Level; next?: LevelSummary }) {
  const steps = level.tutorial!;
  const table = level.tables[0]!;
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<{ column?: string; row?: number } | null>(null);
  const [viz, setViz] = useState<Viz | null>(null);
  const [error, setError] = useState<FriendlyError | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<CompletionResult | null>(null);
  const reduced = useReducedMotionPref();
  const speed = useProgress((s) => s.state.settings.speed);
  const setSettings = useProgress((s) => s.setSettings);
  const hydrate = useProgress((s) => s.hydrate);
  const s = steps[step]!;

  useEffect(() => {
    void hydrate();
    getEngine().setLevel(`level-${level.id}`, level.tables);
    void getEngine().warmUp();
  }, [hydrate, level]);

  const advance = useCallback(() => {
    setPicked(null);
    setStep((i) => Math.min(i + 1, steps.length - 1));
  }, [steps.length]);

  const target = s.target ?? {};
  const correct =
    (s.action === "click-column" && picked?.column === target.column && picked?.row === undefined) ||
    (s.action === "click-row" && picked?.row === target.row && picked?.column === undefined) ||
    (s.action === "click-cell" && picked?.row === target.row && picked?.column === target.column);

  useEffect(() => {
    if (!correct) return;
    const t = setTimeout(advance, reduced ? 300 : 900);
    return () => clearTimeout(t);
  }, [correct, advance, reduced]);

  async function runQuery() {
    setBusy(true);
    setError(null);
    const out = await getEngine().visualize(s.query ?? level.starterQuery);
    setBusy(false);
    if (!out.ok) return setError(out.error);
    setViz(out.viz);
    const st = useProgress.getState();
    st.recordAttempt(level.id, s.query ?? level.starterQuery);
    setDone(st.complete(level.id, level.xp));
  }

  const shownRows = table.rows.slice(0, 8);
  const colIdx = (name?: string) => table.columns.findIndex((c) => c.name === name);
  const isTargetCol = (j: number) => (s.action === "click-column" || s.action === "click-cell") && j === colIdx(target.column);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-3 py-4 sm:px-5">
      <div>
        <p className="text-xs font-semibold tracking-wider text-gold-ink uppercase">Level 0 · Basic training</p>
        <h1 className="mt-1 font-display text-3xl font-bold">{level.title}</h1>
        <p className="mt-2 max-w-2xl font-serif text-[15px] text-ink-muted italic">{level.story}</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(280px,360px)_1fr]">
        <section className="card flex flex-col gap-3 p-5" aria-labelledby="tut-step-title" aria-live="polite">
          <ol className="flex gap-1.5" aria-label={`Step ${step + 1} of ${steps.length}`}>
            {steps.map((_, i) => (
              <li key={i} className={`h-1.5 flex-1 rounded-full ${i < step ? "bg-gold" : i === step ? "bg-primary" : "bg-surface-3"}`} />
            ))}
          </ol>
          <p className="text-xs text-ink-muted">
            Step {step + 1} of {steps.length}
          </p>
          <h2 id="tut-step-title" className="font-display text-xl font-bold text-primary">
            {s.title}
          </h2>
          <p className="text-sm leading-relaxed">{s.body}</p>
          {correct ? (
            <p className="flex items-center gap-1.5 text-sm font-semibold text-success">
              <Check size={16} /> Exactly right!
            </p>
          ) : null}
          {picked && !correct && s.action !== "next" && s.action !== "run-query" ? (
            <p className="text-sm text-gold-ink">Not quite — look for the highlighted outline.</p>
          ) : null}
          {s.action === "next" ? (
            <Button variant="primary" onClick={advance} className="self-start" data-testid="tutorial-next">
              Continue <ChevronRight size={16} />
            </Button>
          ) : null}
          {s.action === "run-query" ? (
            <div className="flex flex-col gap-3">
              <pre className="sql rounded-lg border border-line bg-[var(--editor-bg)] p-3 text-sm">{s.query}</pre>
              <Button variant="primary" size="lg" onClick={runQuery} disabled={busy} data-testid="tutorial-run">
                <Play size={16} /> {busy ? "Running…" : "Run my first query"}
              </Button>
            </div>
          ) : null}
          {done ? (
            <motion.div initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-lg border border-gold/60 bg-gold-soft p-4" data-testid="tutorial-done">
              <p className="flex items-center gap-2 font-display text-lg font-bold text-gold-ink">
                <Sparkles size={18} /> Training complete!
              </p>
              <Stars count={done.level.stars} size={20} className="mt-1" />
              <p className="mt-1 text-sm">{done.xpGained > 0 ? `+${done.xpGained} XP. ` : ""}You just ran a real SQL query. Now write one yourself.</p>
              {next ? (
                <ButtonLink href={`/level/${next.id}`} variant="primary" className="mt-3 w-full" data-testid="tutorial-continue">
                  Continue to Level {next.id}: {next.title}
                </ButtonLink>
              ) : null}
            </motion.div>
          ) : null}
          {step < steps.length - 1 ? (
            <button type="button" onClick={() => setStep(steps.length - 1)} className="mt-auto self-start text-xs text-ink-muted underline-offset-2 hover:underline">
              Skip to the first query
            </button>
          ) : null}
        </section>

        <section className="card min-w-0 p-4" aria-label="Interactive table">
          {viz ? (
            viz.supported ? (
              <Player stages={viz.stages} speed={speed} onSpeedChange={(v) => setSettings({ speed: v })} reducedMotion={reduced} />
            ) : (
              <p>{viz.reason}</p>
            )
          ) : (
            <>
              <p className="mb-2 font-mono text-sm font-semibold">
                <span className="text-ink-muted">table </span>
                {table.name}
              </p>
              <div className="overflow-x-auto rounded-lg border border-line">
                <table className="w-max min-w-full border-collapse text-left text-[13px]">
                  <caption className="sr-only">The {table.name} table (first {shownRows.length} rows)</caption>
                  <thead className="bg-surface-2">
                    <tr>
                      {table.columns.map((c, j) => (
                        <th key={c.name} scope="col" className="p-0">
                          <button
                            type="button"
                            onClick={() => setPicked({ column: c.name })}
                            className={`w-full px-3 py-2 text-left font-mono text-xs font-semibold transition-colors hover:bg-gold-soft ${
                              picked?.column === c.name && picked.row === undefined ? "bg-gold-soft text-gold-ink" : ""
                            } ${s.action === "click-column" && isTargetCol(j) ? "ring-2 ring-gold ring-inset" : ""}`}
                            aria-pressed={picked?.column === c.name && picked.row === undefined}
                            data-testid={`col-${c.name}`}
                          >
                            {c.name}
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {shownRows.map((r, i) => {
                      const rowPicked = picked?.row === i && picked.column === undefined;
                      const rowTarget = s.action === "click-row" && i === target.row;
                      return (
                        <tr
                          key={i}
                          className={`border-t border-line transition-colors ${rowPicked ? "bg-gold-soft" : picked?.column && picked.row === undefined ? "" : ""} ${rowTarget ? "outline-2 -outline-offset-2 outline-gold" : ""}`}
                        >
                          {r.map((v, j) => {
                            const colPicked = picked?.column === table.columns[j]!.name && picked.row === undefined;
                            const cellPicked = picked?.row === i && picked.column === table.columns[j]!.name;
                            const cellTarget = s.action === "click-cell" && i === target.row && isTargetCol(j);
                            return (
                              <td key={j} className={`p-0 ${colPicked ? "bg-gold-soft/70" : ""} ${cellPicked ? "bg-gold text-[#24140f]" : ""}`}>
                                <button
                                  type="button"
                                  onClick={() => (s.action === "click-cell" ? setPicked({ row: i, column: table.columns[j]!.name }) : setPicked({ row: i }))}
                                  className={`w-full px-3 py-1.5 text-left font-mono text-[12.5px] whitespace-nowrap ${cellTarget ? "ring-2 ring-gold ring-inset" : ""}`}
                                  aria-label={`Row ${i + 1}, ${table.columns[j]!.name}: ${v === null ? "NULL" : v}`}
                                  data-testid={`cell-${i}-${table.columns[j]!.name}`}
                                >
                                  <Cell value={v} />
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-xs text-ink-muted">Showing {shownRows.length} of {table.rows.length} rows.</p>
            </>
          )}
          {error ? <ErrorCard error={error} /> : null}
        </section>
      </div>
    </div>
  );
}
