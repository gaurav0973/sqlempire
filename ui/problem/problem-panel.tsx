"use client";
import { useState } from "react";
import { leetcodeUrl, SECTIONS, type Problem } from "@/content/schema";
import { Level } from "../chai/ui/level";
import { Badge, Button, TabPanel, Tabs } from "../primitives";
import { ArrowUpRight, Bulb, Check, Lock } from "../icons";
import { TablesPanel } from "./tables-panel";

type Tab = "problem" | "tables" | "hints" | "concepts";

const levelName = { easy: "Easy", medium: "Medium", hard: "Hard" } as const;

export function ProblemPanel({
  problem,
  solved,
  hintsRevealed,
  onRevealHint,
  conceptsTab = false,
}: {
  problem: Problem;
  solved: boolean;
  hintsRevealed: number;
  onRevealHint: () => void;
  /**
   * Teach the problem's concepts in their own tab after Hints, instead of a short card under the task.
   */
  conceptsTab?: boolean;
}) {
  const [tab, setTab] = useState<Tab>("problem");
  const section = SECTIONS.find((s) => s.id === problem.section)!;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="px-4 pt-4">
        <p className="text-ink-muted text-xs">
          {section.name} · Problem {problem.id} of 50
        </p>
        <h1 className="mt-1 text-xl leading-tight font-medium sm:text-2xl">{problem.title}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <Level level={levelName[problem.difficulty]} />
          {solved ? (
            <Badge tone="success">
              <Check size={11} /> Solved
            </Badge>
          ) : null}
          <a
            href={leetcodeUrl(problem.slug)}
            target="_blank"
            rel="noopener noreferrer"
            className="text-ink-muted hover:text-brand inline-flex items-center gap-0.5 text-xs transition-colors duration-200"
          >
            LeetCode {problem.leetcodeId} <ArrowUpRight size={12} />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </div>
      </header>
      <Tabs
        idPrefix="brief"
        label="Problem information"
        value={tab}
        onChange={setTab}
        className="border-border mt-3 border-b px-2"
        tabs={[
          { id: "problem", label: "Problem" },
          {
            id: "tables",
            label: "Tables",
            badge: <span className="text-ink-muted text-[10px]">{problem.tables.length}</span>,
          },
          {
            id: "hints",
            label: "Hints",
            badge: <span className="text-ink-muted text-[10px]">{hintsRevealed}/3</span>,
          },
          ...(conceptsTab ? [{ id: "concepts" as const, label: "Concepts" }] : []),
        ]}
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <TabPanel
          idPrefix="brief"
          id="problem"
          active={tab === "problem"}
          className="flex flex-col gap-5 outline-none"
        >
          <div className="prose-task text-sm leading-relaxed" data-testid="task">
            {problem.task.split(/\n\s*\n/).map((para, i) => (
              <p key={i}>{para.replace(/\n/g, " ")}</p>
            ))}
          </div>
          <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-3 gap-y-2 text-sm">
            <dt className="text-ink-muted text-xs">Return</dt>
            <dd className="flex flex-wrap gap-1.5">
              {problem.returns.map((c) => (
                <code
                  key={c}
                  className="border-border bg-surface-2 rounded border px-1.5 py-0.5 font-mono text-xs"
                >
                  {c}
                </code>
              ))}
            </dd>
            <dt className="text-ink-muted text-xs">Order</dt>
            <dd className="text-sm">{problem.orderNote ?? "Any order."}</dd>
            <dt className="text-ink-muted text-xs">Tables</dt>
            <dd className="flex flex-wrap gap-1.5">
              {problem.tables.map((t) => (
                <button
                  key={t.name}
                  type="button"
                  onClick={() => setTab("tables")}
                  className="decoration-border hover:decoration-foreground cursor-pointer font-mono text-xs underline underline-offset-4"
                >
                  {t.name}
                </button>
              ))}
            </dd>
          </dl>
          {conceptsTab ? null : <ConceptCard problem={problem} />}
          {problem.kind === "mutation" ? (
            <p className="text-ink-muted text-xs">
              This problem changes the table with DELETE. Each run starts again from the original
              rows.
            </p>
          ) : (
            <p className="text-ink-muted text-xs">
              Queries run on SQLite in your browser. MySQL&apos;s DATEDIFF, DATE_FORMAT, IF and
              CONCAT work too.
            </p>
          )}
        </TabPanel>
        <TabPanel idPrefix="brief" id="tables" active={tab === "tables"} className="outline-none">
          <TablesPanel tables={problem.tables} />
        </TabPanel>
        <TabPanel
          idPrefix="brief"
          id="hints"
          active={tab === "hints"}
          className="flex flex-col gap-2 outline-none"
        >
          <p className="text-ink-muted text-xs">
            Each hint is more specific than the last. The third one is the answer.
          </p>
          {problem.hints.map((h, i) => (
            <div
              key={i}
              className={`rounded-xl border p-3 text-sm ${i < hintsRevealed ? "border-card-edge-hover" : "border-border text-ink-muted border-dashed"}`}
            >
              <p className="text-ink-muted mb-1 text-xs font-medium">Hint {i + 1}</p>
              {i < hintsRevealed ? (
                <p className={i === 2 ? "sql whitespace-pre-wrap" : ""}>{h}</p>
              ) : i === hintsRevealed ? (
                <Button
                  size="sm"
                  variant="soft"
                  onClick={onRevealHint}
                  data-testid={`reveal-hint-${i + 1}`}
                >
                  <Bulb size={14} /> Reveal hint {i + 1}
                </Button>
              ) : (
                <p className="flex items-center gap-1.5 text-xs">
                  <Lock size={12} /> Reveal hint {i} first
                </p>
              )}
            </div>
          ))}
        </TabPanel>
        {conceptsTab ? (
          <TabPanel
            idPrefix="brief"
            id="concepts"
            active={tab === "concepts"}
            className="flex flex-col gap-4 outline-none"
          >
            {problem.lessons?.length ? (
              <>
                <p className="text-ink-muted text-xs">
                  Everything this problem uses, built up from the basics. Read in order, or jump to
                  the one you need.
                </p>
                {problem.lessons.map((l, i) => (
                  <article key={l.title} className="flex flex-col gap-2" data-testid="lesson">
                    <h3 className="text-sm font-medium">
                      <span className="text-ink-muted mr-1.5 font-mono text-xs">{i + 1}.</span>
                      {l.title}
                    </h3>
                    {l.body.split(/\n\s*\n/).map((para, j) => (
                      <p key={j} className="text-sm leading-relaxed">
                        {para.replace(/\n/g, " ")}
                      </p>
                    ))}
                    {l.example ? (
                      <pre className="sql border-border overflow-x-auto rounded-md border bg-[var(--editor-bg)] p-2.5 whitespace-pre-wrap">
                        {l.example}
                      </pre>
                    ) : null}
                  </article>
                ))}
              </>
            ) : (
              <ConceptCard problem={problem} />
            )}
          </TabPanel>
        ) : null}
      </div>
    </div>
  );
}

function ConceptCard({ problem }: { problem: Problem }) {
  return (
    <section className="border-card-edge rounded-xl border p-3.5" aria-labelledby="concept-title">
      <h2 id="concept-title" className="text-sm font-medium">
        <span className="highlight">{problem.concept.title}</span>
      </h2>
      <p className="text-ink-muted mt-1.5 text-sm leading-relaxed">
        {problem.concept.body.replace(/\n/g, " ")}
      </p>
      {problem.concept.example ? (
        <pre className="sql border-border mt-2.5 overflow-x-auto rounded-md border bg-[var(--editor-bg)] p-2.5 whitespace-pre-wrap">
          {problem.concept.example}
        </pre>
      ) : null}
    </section>
  );
}
