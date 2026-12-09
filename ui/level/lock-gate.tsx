"use client";
import { useEffect, useRef } from "react";
import { useProgress } from "@/store/use-progress";
import { Button, ButtonLink } from "../primitives";
import { Lock } from "../icons";

/** Shown over a level that isn't unlocked yet. The content stays in the page for SEO. */
export function LockGate({ levelId }: { levelId: number }) {
  const setJumpAhead = useProgress((s) => s.setJumpAhead);
  const first = useRef<HTMLAnchorElement>(null);
  useEffect(() => first.current?.focus(), []);
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-bg/80 p-4 backdrop-blur-sm">
      <div role="dialog" aria-modal="true" aria-labelledby="lock-title" className="card w-full max-w-md p-6 text-center" data-testid="lock-gate">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-surface-2 text-ink-muted">
          <Lock size={22} />
        </div>
        <h2 id="lock-title" className="font-display text-xl font-bold">
          This territory is still held by the enemy
        </h2>
        <p className="mt-2 text-sm text-ink-muted">Level {levelId} unlocks when you complete Level {levelId - 1}. Already know SQL? You can jump ahead — every level stays available.</p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <ButtonLink ref={first} href={`/level/${levelId - 1}`} variant="primary">
            Go to Level {levelId - 1}
          </ButtonLink>
          <Button variant="secondary" onClick={() => setJumpAhead(true)} data-testid="jump-ahead">
            Unlock all levels
          </Button>
        </div>
      </div>
    </div>
  );
}
