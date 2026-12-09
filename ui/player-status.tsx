"use client";
import { useEffect } from "react";
import Link from "next/link";
import { useProgress } from "@/store/use-progress";
import { displayStreak, rankFor } from "@/store/rules";
import { Crown, Flame } from "./icons";

/** XP, rank and streak in the header. Hydrates the progress store on first mount. */
export function PlayerStatus() {
  const hydrate = useProgress((s) => s.hydrate);
  const hydrated = useProgress((s) => s.hydrated);
  const xp = useProgress((s) => s.state.xp);
  const streak = useProgress((s) => s.state.streak);
  useEffect(() => {
    void hydrate();
  }, [hydrate]);
  const { rank, next, progress } = rankFor(xp);
  const days = displayStreak(streak);
  return (
    <div className={`flex items-center gap-2 transition-opacity sm:gap-3 ${hydrated ? "opacity-100" : "opacity-0"}`} aria-live="polite">
      <span
        className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-1 text-xs font-semibold"
        title={days ? `${days}-day streak` : "Solve a level today to start a streak"}
      >
        <Flame size={14} className={days ? "text-[#c2410c] dark:text-[#fb923c]" : "text-ink-muted"} />
        <span className="sr-only">Streak:</span>
        {days}
      </span>
      <Link
        href="/learn"
        className="group inline-flex items-center gap-2 rounded-full border border-gold/50 bg-gold-soft py-1 pr-3 pl-1.5 text-xs font-semibold text-gold-ink"
        title={next ? `${next.minXp - xp} XP to ${next.name}` : "Highest rank reached"}
      >
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-gold text-[#24140f]">
          <Crown size={12} />
        </span>
        <span className="hidden sm:inline">{rank.name}</span>
        <span className="relative hidden h-1.5 w-12 overflow-hidden rounded-full bg-gold/25 md:block" aria-hidden="true">
          <span className="absolute inset-y-0 left-0 rounded-full bg-gold" style={{ width: `${progress * 100}%` }} />
        </span>
        <span>
          {xp.toLocaleString()} <span className="sr-only">experience points</span>
          <span aria-hidden="true">XP</span>
        </span>
      </Link>
    </div>
  );
}
