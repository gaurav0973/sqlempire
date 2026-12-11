import type { Badge } from "@/lib/gamify";
import { Level } from "../chai/ui/level";
import { BadgeMark, badgeIcon } from "./badges";

const R = 44;
const C = 2 * Math.PI * R;
const NAMES = { easy: "Easy", medium: "Medium", hard: "Hard" } as const;

/** Problems solved: a ring with the count in the middle, and Easy, Medium and Hard beside it. */
export function SolvedCard({
  solved,
  total,
  byLevel,
}: {
  solved: number;
  total: number;
  byLevel: { level: keyof typeof NAMES; done: number; total: number }[];
}) {
  const pct = total ? solved / total : 0;
  return (
    <section aria-labelledby="solved-h" className="card-chai p-5">
      <h2 id="solved-h" className="text-sm font-medium">
        Solved problems
      </h2>
      <div className="mt-4 flex flex-wrap items-center gap-6">
        <div
          className="relative size-32 shrink-0"
          role="img"
          aria-label={`${solved} of ${total} problems solved`}
        >
          <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
            <circle
              cx="50"
              cy="50"
              r={R}
              fill="none"
              strokeWidth="6"
              className="stroke-black/[0.08] dark:stroke-white/10"
            />
            <circle
              cx="50"
              cy="50"
              r={R}
              fill="none"
              strokeWidth="6"
              strokeLinecap="round"
              stroke="var(--highlight)"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - pct)}
              className="transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-montserrat text-3xl leading-none font-medium tabular-nums">
              {solved}
              <span className="text-ink-muted text-base">/{total}</span>
            </span>
            <span className="text-ink-muted mt-1 text-[11px]">Solved</span>
          </div>
        </div>
        <ul className="flex min-w-[10rem] flex-1 flex-col gap-2">
          {byLevel.map((l) => (
            <li
              key={l.level}
              className="border-border flex items-center justify-between gap-3 rounded-lg border px-3 py-2"
            >
              <Level level={NAMES[l.level]} />
              <span className="text-sm tabular-nums">
                {l.done}
                <span className="text-ink-muted">/{l.total}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Badges at a glance: how many are earned, the latest few, and the one you are closest to. */
export function BadgesCard({
  earned,
  total,
  recent,
  next,
}: {
  earned: number;
  total: number;
  recent: Badge[];
  next?: Badge;
}) {
  return (
    <section aria-labelledby="badges-sum-h" className="card-chai flex flex-col p-5">
      <h2 id="badges-sum-h" className="text-sm font-medium">
        Badges
      </h2>
      <p className="font-montserrat mt-3 text-4xl leading-none font-medium tabular-nums">
        {earned}
        <span className="text-ink-muted text-lg">/{total}</span>
      </p>
      {recent.length ? (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Latest badges">
          {recent.map((b) => (
            <li key={b.id} title={b.name}>
              <BadgeMark icon={badgeIcon(b)} earned size="lg" />
              <span className="sr-only">{b.name}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {next ? (
        <div className="mt-auto pt-4">
          <p className="text-ink-muted text-xs">Next badge</p>
          <p className="mt-0.5 text-sm font-medium">{next.name}</p>
          <div
            className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/10"
            role="progressbar"
            aria-label={`Progress to ${next.name}`}
            aria-valuemin={0}
            aria-valuemax={next.max}
            aria-valuenow={next.value}
          >
            <div
              className="bg-highlight h-full rounded-full"
              style={{ width: `${(next.value / next.max) * 100}%` }}
            />
          </div>
          <p className="text-ink-muted mt-1 text-[11px] tabular-nums">
            {next.hint} ({next.value}/{next.max})
          </p>
        </div>
      ) : (
        <p className="text-ink-muted mt-auto pt-4 text-sm">Every badge earned.</p>
      )}
    </section>
  );
}
