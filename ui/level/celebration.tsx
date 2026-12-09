"use client";
import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { CompletionResult } from "@/store/rules";
import { rankFor } from "@/store/rules";
import { Stars } from "../stars";
import { ButtonLink, Button } from "../primitives";
import { Crown, Sparkles } from "../icons";

export function Celebration({
  result,
  xpBefore,
  nextHref,
  nextTitle,
  onClose,
  reducedMotion,
}: {
  result: CompletionResult;
  xpBefore: number;
  nextHref?: string;
  nextTitle?: string;
  onClose: () => void;
  reducedMotion: boolean;
}) {
  const primary = useRef<HTMLAnchorElement>(null);
  const before = rankFor(xpBefore).rank;
  const after = rankFor(xpBefore + result.xpGained).rank;
  const rankUp = after.minXp > before.minXp;

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    primary.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [onClose]);

  const particles = reducedMotion ? [] : Array.from({ length: 18 }, (_, i) => i);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={onClose}>
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="celebrate-title"
        data-testid="celebration"
        onClick={(e) => e.stopPropagation()}
        initial={reducedMotion ? false : { scale: 0.92, opacity: 0, y: 12 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 24 }}
        className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-gold/60 bg-surface p-6 text-center shadow-2xl"
      >
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          {particles.map((i) => {
            const angle = (i / particles.length) * Math.PI * 2;
            return (
              <motion.span
                key={i}
                className="absolute top-16 left-1/2 h-1.5 w-1.5 rounded-full"
                style={{ background: i % 3 ? "var(--gold)" : "var(--primary)" }}
                initial={{ x: 0, y: 0, opacity: 1 }}
                animate={{ x: Math.cos(angle) * 140, y: Math.sin(angle) * 90, opacity: 0 }}
                transition={{ duration: 1.1, ease: "easeOut", delay: 0.1 }}
              />
            );
          })}
        </div>
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-gold-soft text-gold-ink">
          <Sparkles size={28} />
        </div>
        <h2 id="celebrate-title" className="font-display text-2xl font-bold text-primary">
          {result.firstClear ? "Victory!" : result.starsGained > 0 ? "Improved!" : "Solved again"}
        </h2>
        <Stars count={result.level.stars} size={26} className="mt-3 justify-center" />
        <p className="mt-3 text-sm text-ink-muted">
          {result.xpGained > 0 ? (
            <>
              You earned <strong className="text-gold-ink">+{result.xpGained} XP</strong>.
            </>
          ) : (
            "You already claimed the XP for this level."
          )}
        </p>
        <ul className="mt-3 space-y-1 text-left text-xs text-ink-muted">
          <li>★ Solved the challenge</li>
          <li className={result.level.stars >= 2 && result.level.hintsUsed <= 1 ? "" : "opacity-60"}>★ Used at most one hint ({result.level.hintsUsed} used)</li>
          <li className={result.level.attempts <= 3 ? "" : "opacity-60"}>★ Solved within 3 submissions ({result.level.attempts} made)</li>
        </ul>
        {rankUp ? (
          <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-gold-soft px-3 py-1 text-sm font-semibold text-gold-ink">
            <Crown size={14} /> Promoted to {after.name}!
          </p>
        ) : null}
        <div className="mt-5 flex flex-col gap-2">
          {nextHref ? (
            <ButtonLink ref={primary} href={nextHref} variant="primary" size="lg" data-testid="next-level">
              Next: {nextTitle}
            </ButtonLink>
          ) : (
            <ButtonLink ref={primary} href="/learn" variant="primary" size="lg">
              Back to the map
            </ButtonLink>
          )}
          <Button variant="ghost" onClick={onClose}>
            Stay on this level
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
