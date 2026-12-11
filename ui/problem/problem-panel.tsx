"use client";
import { useState } from "react";
import Link from "next/link";
import {
  leetcodeUrl,
  SECTIONS,
  type Concept,
  type PublicProblem,
  type ProblemSummary,
} from "@/content/schema";
import { CodeBlock, InlineCode, Prose } from "../code-text";
import { Level } from "../chai/ui/level";
import { usePlay } from "@/store/use-play";
import { Badge, Button, TabPanel, Tabs } from "../primitives";
import { ArrowUpRight, Bulb, Check, Lock } from "../icons";
import { ProblemFeedback } from "./problem-feedback";
import { TablesPanel } from "./tables-panel";
import { SubmissionsList } from "../submissions-list";
import { useHints } from "./use-hints";

/** Every problem has three hints; their text comes from the server as they are revealed. */
const HINTS = 3;

type Tab = "problem" | "tables" | "hints" | "concepts" | "feedback" | "submissions";

const levelName = { easy: "Easy", medium: "Medium", hard: "Hard" } as const;

export function ProblemPanel({
  problem,
  solved,
  hintsRevealed,
  onRevealHint,
  concepts,
  next,
  attempts,
}: {
  problem: PublicProblem;
  /** The glossary entries this problem uses, shown in the Concepts tab. */
  concepts: Concept[];
  solved: boolean;
  hintsRevealed: number;
  onRevealHint: () => void;
  /** The problem after this one, offered once this one is solved. */
  next?: ProblemSummary;
  attempts: number;
}) {
  const [picked, setTab] = useState<Tab>("problem");
  // A Feedback tab appears when a submission has a verdict, and opens by itself each time one arrives.
  const verdict = usePlay((s) => s.verdict);
  const [seen, setSeen] = useState(verdict);
  if (verdict !== seen) {
    setSeen(verdict);
    if (verdict) setTab("feedback");
  }
  const tab: Tab = picked === "feedback" && !verdict ? "problem" : picked;
  const section = SECTIONS.find((s) => s.id === problem.section)!;
  const hints = useHints(problem.slug, hintsRevealed);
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
          ...(verdict
            ? [
                {
                  id: "feedback" as const,
                  label: "Feedback",
                  badge: verdict.pass ? <Check size={11} /> : undefined,
                },
              ]
            : []),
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
          {
            id: "concepts",
            label: "Concepts",
            badge: <span className="text-ink-muted text-[10px]">{concepts.length}</span>,
          },
          { id: "submissions", label: "Submissions" },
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
            <Prose text={problem.task} />
          </div>
          <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-3 gap-y-2 text-sm">
            <dt className="text-ink-muted text-xs">Return</dt>
            <dd className="flex flex-wrap gap-1.5">
              {problem.returns.map((c) => (
                <InlineCode key={c}>{c}</InlineCode>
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
          {problem.kind === "mutation" ? (
            <p className="text-ink-muted text-xs">
              This problem changes the table with DELETE. Each run starts again from the original
              rows.
            </p>
          ) : (
            <p className="text-ink-muted text-xs">
              Queries run on SQLite in your browser. How that differs from MySQL is in the{" "}
              <Link
                href="/#faq"
                className="hover:text-foreground underline underline-offset-4 transition-colors"
              >
                questions on the homepage
              </Link>
              .
            </p>
          )}
        </TabPanel>
        <TabPanel
          idPrefix="brief"
          id="feedback"
          active={tab === "feedback"}
          className="outline-none"
        >
          <ProblemFeedback next={next} attempts={attempts} />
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
          <p className="text-ink-muted text-xs">Each hint says more. The third is the answer.</p>
          {Array.from({ length: HINTS }, (_, i) => (
            <div
              key={i}
              className={`rounded-xl border p-3 text-sm ${i < hintsRevealed ? "border-card-edge-hover" : "border-border text-ink-muted border-dashed"}`}
            >
              <p className="text-ink-muted mb-1 text-xs font-medium">Hint {i + 1}</p>
              {i < hintsRevealed ? (
                hints.hints[i] === undefined ? (
                  <p className="text-ink-muted text-xs" role="status">
                    {hints.failed
                      ? "Could not load this hint. Reload the page to try again."
                      : "Loading…"}
                  </p>
                ) : i === 2 ? (
                  <CodeBlock code={hints.hints[i]} />
                ) : (
                  <Prose text={hints.hints[i]} className="leading-relaxed" />
                )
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
        <TabPanel
          idPrefix="brief"
          id="concepts"
          active={tab === "concepts"}
          className="flex flex-col gap-5 outline-none"
        >
          {concepts.map((c) => (
            <ConceptNote key={c.name} concept={c} />
          ))}
        </TabPanel>
        <TabPanel
          idPrefix="brief"
          id="submissions"
          active={tab === "submissions"}
          className="outline-none"
        >
          {tab === "submissions" ? <SubmissionsList kind="problem" slug={problem.slug} /> : null}
        </TabPanel>
      </div>
    </div>
  );
}

/** Names that are SQL (LEFT JOIN, %, strftime) read as code; ideas (self join) read as words. */
const isCode = (name: string) => !/[a-z]/.test(name) || !name.includes(" ");

function ConceptNote({ concept: c }: { concept: Concept }) {
  return (
    <article className="flex flex-col gap-2" data-testid="concept">
      <h3 className="flex items-baseline justify-between gap-3 text-sm font-medium">
        {isCode(c.name) ? <InlineCode>{c.name}</InlineCode> : <span>{c.name}</span>}
        {c.lesson ? (
          <Link
            href={`/learn/${c.lesson}`}
            className="text-ink-muted hover:text-brand inline-flex shrink-0 items-center gap-0.5 text-xs font-normal transition-colors"
          >
            Lesson <ArrowUpRight size={12} />
          </Link>
        ) : null}
      </h3>
      <Prose text={c.body} className="text-sm leading-relaxed" />
      {c.example ? <CodeBlock code={c.example} /> : null}
    </article>
  );
}
