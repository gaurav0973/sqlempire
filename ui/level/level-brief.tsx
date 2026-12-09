"use client";
import { useState } from "react";
import type { Level } from "@/content/schema";
import { TERRITORIES } from "@/content/schema";
import { Badge, Button, TabPanel, Tabs } from "../primitives";
import { Book, Bulb, Lock, Scroll, Target } from "../icons";
import { SchemaBrowser } from "../schema-browser";

type Tab = "brief" | "hints" | "schema";

export function LevelBrief({
  level,
  hintsRevealed,
  onRevealHint,
}: {
  level: Level;
  hintsRevealed: number;
  onRevealHint: () => void;
}) {
  const [tab, setTab] = useState<Tab>("brief");
  const territory = TERRITORIES.find((t) => t.id === level.territory)!;
  return (
    <div className="flex min-h-0 flex-col gap-3">
      <div>
        <p className="text-xs font-semibold tracking-wider text-gold-ink uppercase">
          {territory.name} · Level {level.id}
        </p>
        <h1 className="mt-1 font-display text-2xl leading-tight font-bold text-ink">{level.title}</h1>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Badge tone="primary">{level.difficulty}</Badge>
          <Badge tone="gold">{level.xp} XP</Badge>
          {level.concepts.slice(0, 4).map((c) => (
            <Badge key={c}>{c}</Badge>
          ))}
        </div>
      </div>
      <Tabs
        idPrefix="brief"
        label="Level information"
        value={tab}
        onChange={setTab}
        className="rounded-lg bg-surface-2 p-1"
        tabs={[
          { id: "brief", label: <><Scroll size={14} /> Brief</> },
          { id: "hints", label: <><Bulb size={14} /> Hints</>, badge: <span className="text-[10px] text-ink-muted">{hintsRevealed}/3</span> },
          { id: "schema", label: <><Book size={14} /> Schema</> },
        ]}
      />
      <div className="min-h-0 overflow-y-auto pr-1">
        <TabPanel idPrefix="brief" id="brief" active={tab === "brief"} className="flex flex-col gap-4 outline-none">
          <p className="font-serif text-[15px] leading-relaxed text-ink italic">{level.story}</p>
          <div className="rounded-lg border-l-4 border-primary bg-surface p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-primary uppercase">
              <Target size={14} /> Your task
            </p>
            <p className="mt-1 text-sm leading-relaxed font-medium" data-testid="task">
              {level.task}
            </p>
            {level.orderMatters ? <p className="mt-1 text-xs text-ink-muted">Row order matters for this level.</p> : null}
          </div>
          <div className="rounded-lg border border-line bg-surface p-3">
            <p className="text-xs font-semibold tracking-wider text-gold-ink uppercase">Concept · {level.concept.title}</p>
            <p className="mt-1.5 text-sm leading-relaxed text-ink">{level.concept.body}</p>
            {level.concept.example ? (
              <pre className="sql mt-2 overflow-x-auto rounded-md border border-line bg-[var(--editor-bg)] p-2 whitespace-pre-wrap">{level.concept.example}</pre>
            ) : null}
          </div>
        </TabPanel>
        <TabPanel idPrefix="brief" id="hints" active={tab === "hints"} className="flex flex-col gap-2 outline-none">
          <p className="text-xs text-ink-muted">Hints get more specific. Revealing more than one costs a star.</p>
          {level.hints.map((h, i) => (
            <div key={i} className={`rounded-lg border p-3 text-sm ${i < hintsRevealed ? "border-gold/50 bg-gold-soft/50" : "border-dashed border-line-strong text-ink-muted"}`}>
              <p className="mb-1 text-[11px] font-semibold tracking-wider uppercase">Hint {i + 1}</p>
              {i < hintsRevealed ? (
                <p className={i === 2 ? "sql whitespace-pre-wrap" : ""}>{h}</p>
              ) : i === hintsRevealed ? (
                <Button size="sm" variant="secondary" onClick={onRevealHint} data-testid={`reveal-hint-${i + 1}`}>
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
        <TabPanel idPrefix="brief" id="schema" active={tab === "schema"} className="outline-none">
          <SchemaBrowser tables={level.tables} />
        </TabPanel>
      </div>
    </div>
  );
}
