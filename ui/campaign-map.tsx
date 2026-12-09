"use client";
import Link from "next/link";
import { useEffect } from "react";
import { motion } from "framer-motion";
import { TERRITORIES, type LevelSummary } from "@/content/schema";
import { useProgress } from "@/store/use-progress";
import { displayStreak, isUnlocked, nextLevelId, rankFor, RANKS } from "@/store/rules";
import { useReducedMotionPref } from "./use-reduced-motion";
import { ButtonLink } from "./primitives";
import { Check, Crown, Emblem, Flame, Lock, Star } from "./icons";
import { Stars } from "./stars";

export function CampaignMap({ levels }: { levels: LevelSummary[] }) {
  const hydrate = useProgress((s) => s.hydrate);
  const hydrated = useProgress((s) => s.hydrated);
  const state = useProgress((s) => s.state);
  const setJumpAhead = useProgress((s) => s.setJumpAhead);
  const reduced = useReducedMotionPref();
  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const ids = levels.map((l) => l.id);
  const current = nextLevelId(ids, state);
  const { rank, next, progress } = rankFor(state.xp);
  const totalStars = Object.values(state.levels).reduce((a, l) => a + (l.stars ?? 0), 0);
  const completed = levels.filter((l) => state.levels[String(l.id)]?.completed).length;
  const currentLevel = levels.find((l) => l.id === current);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <header className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <p className="text-xs font-semibold tracking-wider text-gold-ink uppercase">Campaign map</p>
          <h1 className="mt-1 font-display text-3xl font-bold sm:text-4xl">Conquer the seven territories</h1>
          <p className="mt-2 max-w-xl text-ink-muted">Each territory teaches one family of SQL. Clear a level to unlock the next — or jump ahead if you already know the basics.</p>
        </div>
        {currentLevel ? (
          <ButtonLink href={`/level/${current}`} variant="primary" size="lg" data-testid="continue">
            {completed === 0 ? "Start" : "Continue"}: Level {current}
          </ButtonLink>
        ) : null}
      </header>

      <section aria-label="Your standing" className={`card mt-6 grid gap-4 p-4 transition-opacity sm:grid-cols-4 ${hydrated ? "" : "opacity-0"}`}>
        <div className="sm:col-span-2">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Crown size={16} className="text-gold" /> {rank.name}
            <span className="font-normal text-ink-muted">· {state.xp.toLocaleString()} XP</span>
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-label="Progress to next rank" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
            <div className="h-full rounded-full bg-gradient-to-r from-primary to-gold" style={{ width: `${progress * 100}%` }} />
          </div>
          <p className="mt-1 text-xs text-ink-muted">{next ? `${(next.minXp - state.xp).toLocaleString()} XP to ${next.name}` : "You rule the Empire."}</p>
          <ol className="mt-2 flex gap-2 text-[11px] text-ink-muted" aria-label="Ranks">
            {RANKS.map((r) => (
              <li key={r.id} className={state.xp >= r.minXp ? "font-semibold text-gold-ink" : ""}>
                {r.name}
              </li>
            ))}
          </ol>
        </div>
        <Stat icon={<Flame size={16} className="text-[#c2410c] dark:text-[#fb923c]" />} label="Day streak" value={displayStreak(state.streak)} sub={`Best: ${state.streak.best}`} />
        <Stat icon={<Star size={16} filled className="text-gold" />} label="Stars" value={totalStars} sub={`${completed}/${levels.length} levels cleared`} />
      </section>

      <label className="mt-4 inline-flex cursor-pointer items-center gap-2 text-sm">
        <input type="checkbox" checked={state.jumpAhead} onChange={(e) => setJumpAhead(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" data-testid="jump-ahead-toggle" />
        Jump ahead (unlock every level)
      </label>

      <ol className="mt-8 flex flex-col gap-8">
        {TERRITORIES.map((t, ti) => {
          const tl = levels.filter((l) => l.territory === t.id);
          const done = tl.filter((l) => state.levels[String(l.id)]?.completed).length;
          return (
            <li key={t.id}>
              <section aria-labelledby={`terr-${t.id}`} className="card overflow-hidden">
                <div className="flex items-center gap-3 border-b border-line bg-surface-2 px-4 py-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-gold">
                    <Emblem kind={t.emblem} size={22} />
                  </span>
                  <div className="min-w-0">
                    <h2 id={`terr-${t.id}`} className="font-display text-lg font-bold">
                      <span className="text-ink-muted">{["I", "II", "III", "IV", "V", "VI", "VII"][ti]}.</span> {t.name}
                    </h2>
                    <p className="truncate text-xs text-ink-muted">{t.tagline}</p>
                  </div>
                  <p className="ml-auto text-xs font-semibold whitespace-nowrap text-ink-muted">
                    {done}/{tl.length}
                  </p>
                </div>
                <ol className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-3 p-4">
                  {tl.map((l) => {
                    const p = state.levels[String(l.id)];
                    const unlocked = isUnlocked(l.id, state);
                    const isCurrent = l.id === current && hydrated;
                    return (
                      <li key={l.id}>
                        <Link
                          href={`/level/${l.id}`}
                          aria-label={`Level ${l.id}: ${l.title}${p?.completed ? `, completed with ${p.stars} stars` : unlocked ? "" : ", locked"}`}
                          className={`group relative flex h-full flex-col gap-1 rounded-xl border p-3 transition-all hover:-translate-y-0.5 hover:shadow-md ${
                            p?.completed ? "border-gold/60 bg-gold-soft/50" : isCurrent ? "border-primary bg-surface ring-2 ring-primary/30" : unlocked ? "border-line bg-surface" : "border-dashed border-line-strong bg-surface/50 opacity-75"
                          }`}
                          data-testid={`map-level-${l.id}`}
                        >
                          <span className="flex items-center justify-between">
                            <span
                              className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${
                                p?.completed ? "bg-gold text-[#24140f]" : isCurrent ? "bg-primary text-on-primary" : "bg-surface-3 text-ink-muted"
                              }`}
                            >
                              {p?.completed ? <Check size={16} /> : unlocked ? l.id : <Lock size={14} />}
                            </span>
                            {isCurrent && !reduced ? (
                              <motion.span className="h-2 w-2 rounded-full bg-primary" animate={{ scale: [1, 1.6, 1], opacity: [1, 0.4, 1] }} transition={{ repeat: Infinity, duration: 1.8 }} aria-hidden="true" />
                            ) : null}
                          </span>
                          <span className="text-sm leading-snug font-semibold">{l.title}</span>
                          <span className="mt-auto flex items-center justify-between pt-1 text-[11px] text-ink-muted">
                            <span className="truncate">{l.concepts[0]}</span>
                            {p?.completed ? <Stars count={p.stars} size={11} /> : <span>{l.xp} XP</span>}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              </section>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Stat({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: number; sub: string }) {
  return (
    <div>
      <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
        {icon} {label}
      </p>
      <p className="mt-1 font-display text-2xl font-bold">{value}</p>
      <p className="text-xs text-ink-muted">{sub}</p>
    </div>
  );
}
