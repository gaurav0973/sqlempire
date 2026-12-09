"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { IconButton } from "@/ui/primitives";
import { Info, Pause, Play, Restart, SkipEnd, StepBack, StepForward } from "@/ui/icons";
import type { Stage } from "../types";
import { StageView } from "./stage-views";

/** Base time each stage stays on screen during autoplay, at 1× speed. */
const STAGE_MS = 3600;

export interface PlayerProps {
  stages: Stage[];
  speed: number;
  onSpeedChange: (s: number) => void;
  reducedMotion: boolean;
  onStageChange?: (stage: Stage | null) => void;
  /** Start playing automatically. */
  autoPlay?: boolean;
}

const clauseTone: Partial<Record<Stage["kind"], string>> = {
  cte: "border-info/50",
  source: "border-info/50",
  join: "border-info/50",
  subquery: "border-info/50",
  where: "border-danger/50",
  having: "border-danger/50",
  group: "border-gold/60",
  select: "border-primary/50",
  distinct: "border-primary/50",
  order: "border-gold/60",
  limit: "border-danger/50",
  result: "border-success/60",
};

export function Player({ stages, speed, onSpeedChange, reducedMotion, onStageChange, autoPlay = true }: PlayerProps) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(autoPlay && !reducedMotion);
  const last = stages.length - 1;
  const stage = stages[Math.min(index, last)]!;

  // Reset when a new visualization arrives.
  const [prevStages, setPrevStages] = useState(stages);
  if (prevStages !== stages) {
    setPrevStages(stages);
    setIndex(0);
    setPlaying(autoPlay && !reducedMotion);
  }

  useEffect(() => {
    onStageChange?.(stage);
  }, [stage, onStageChange]);
  useEffect(() => () => onStageChange?.(null), [onStageChange]);

  useEffect(() => {
    if (!playing) return;
    if (index >= last) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setIndex((i) => Math.min(i + 1, last)), STAGE_MS / speed);
    return () => clearTimeout(t);
  }, [playing, index, last, speed]);

  const go = (i: number) => {
    setIndex(Math.max(0, Math.min(last, i)));
  };

  return (
    <section
      aria-label="Query visualizer"
      className="flex min-h-0 flex-col gap-3"
      data-testid="visualizer"
      onKeyDown={(e) => {
        if ((e.target as HTMLElement).tagName === "INPUT") return;
        if (e.key === "ArrowRight") {
          e.preventDefault();
          setPlaying(false);
          go(index + 1);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          setPlaying(false);
          go(index - 1);
        } else if (e.key === " " && (e.target as HTMLElement).tagName !== "BUTTON") {
          e.preventDefault();
          setPlaying((p) => !p);
        }
      }}
    >
      {/* Timeline */}
      <ol className="flex gap-1 overflow-x-auto pb-1" aria-label="Execution steps">
        {stages.map((s, i) => (
          <li key={s.id} className="shrink-0">
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                go(i);
              }}
              aria-current={i === index ? "step" : undefined}
              aria-label={`Step ${i + 1}: ${s.clause}`}
              className={`flex h-8 items-center gap-1.5 rounded-md border-b-2 px-2.5 font-mono text-[11px] font-semibold tracking-wide transition-colors ${
                i === index
                  ? `bg-primary text-on-primary ${clauseTone[s.kind]}`
                  : i < index
                    ? `bg-surface-2 text-ink ${clauseTone[s.kind]}`
                    : `bg-surface text-ink-muted ${clauseTone[s.kind]}`
              }`}
            >
              <span className="opacity-70">{i + 1}</span>
              {s.clause}
            </button>
          </li>
        ))}
      </ol>

      {/* Explanation */}
      <div className="flex items-start gap-2 rounded-lg border border-line bg-surface-2 px-3 py-2.5">
        <Info size={16} className="mt-0.5 shrink-0 text-primary" />
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink" aria-live="polite" data-testid="stage-explanation">
            {stage.explanation}
          </p>
          {stage.note ? <p className="mt-1 text-xs text-gold-ink">{stage.note}</p> : null}
        </div>
      </div>

      {/* Stage */}
      <div className="min-h-[180px]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={stage.id}
            initial={reducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: -6, transition: { duration: 0.15 } }}
            transition={{ duration: 0.2 }}
          >
            <StageView stage={stage} speed={speed} instant={reducedMotion} />
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Controls */}
      <div className="sticky bottom-0 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-line bg-surface/95 px-2 py-1.5 backdrop-blur">
        <div className="flex items-center gap-0.5" role="group" aria-label="Playback">
          <IconButton label="Restart" onClick={() => { go(0); setPlaying(!reducedMotion); }}>
            <Restart size={16} />
          </IconButton>
          <IconButton label="Step back" onClick={() => { setPlaying(false); go(index - 1); }} disabled={index === 0}>
            <StepBack size={16} />
          </IconButton>
          <IconButton
            label={playing ? "Pause" : "Play"}
            active
            onClick={() => {
              if (!playing && index >= last) go(0);
              setPlaying((p) => !p);
            }}
            data-testid="viz-play"
          >
            {playing ? <Pause size={16} /> : <Play size={16} />}
          </IconButton>
          <IconButton label="Step forward" onClick={() => { setPlaying(false); go(index + 1); }} disabled={index >= last} data-testid="viz-next">
            <StepForward size={16} />
          </IconButton>
          <IconButton label="Skip to final result" onClick={() => { setPlaying(false); go(last); }} disabled={index >= last} data-testid="viz-skip">
            <SkipEnd size={16} />
          </IconButton>
        </div>
        <label className="flex min-w-[140px] flex-1 items-center gap-2 text-xs text-ink-muted">
          <span className="whitespace-nowrap">
            Step {index + 1}/{stages.length}
          </span>
          <input
            type="range"
            min={0}
            max={last}
            step={1}
            value={index}
            onChange={(e) => {
              setPlaying(false);
              go(Number(e.target.value));
            }}
            aria-label="Scrub timeline"
            aria-valuetext={`Step ${index + 1} of ${stages.length}: ${stage.clause}`}
            className="h-1.5 w-full cursor-pointer accent-[var(--primary)]"
          />
        </label>
        <label className="flex items-center gap-2 text-xs text-ink-muted">
          Speed
          <input
            type="range"
            min={0.5}
            max={3}
            step={0.25}
            value={speed}
            onChange={(e) => onSpeedChange(Number(e.target.value))}
            aria-label="Animation speed"
            aria-valuetext={`${speed} times`}
            className="h-1.5 w-20 cursor-pointer accent-[var(--gold)]"
          />
          <span className="w-8 tabular-nums">{speed}×</span>
        </label>
      </div>
      {reducedMotion ? <p className="text-[11px] text-ink-muted">Reduced motion is on: steps change without animation. Use the step buttons or ← → keys.</p> : null}
    </section>
  );
}
