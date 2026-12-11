import type { Badge, BadgeIcon } from "@/lib/gamify";
import { Bulb, Check, Flame, Key, Lock, Play, Scroll, Sparkles } from "../icons";

const ICONS: Record<BadgeIcon, typeof Check> = {
  run: Play,
  check: Check,
  star: Sparkles,
  key: Key,
  bulb: Bulb,
  scroll: Scroll,
  flame: Flame,
};

/** Every badge: earned ones in the cream highlight, the rest locked with how close they are. */
export function Badges({ badges }: { badges: Badge[] }) {
  const earned = badges.filter((b) => b.earned).length;
  return (
    <section aria-labelledby="badges-h" className="card-chai p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="badges-h" className="text-lg font-medium">
          Badges
        </h2>
        <span className="text-ink-muted text-sm tabular-nums">
          {earned} of {badges.length} earned
        </span>
      </div>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {badges.map((b) => {
          const Icon = b.earned ? ICONS[b.icon] : Lock;
          return (
            <li
              key={b.id}
              data-earned={b.earned}
              className={`border-border flex items-start gap-3 rounded-lg border p-3 ${
                b.earned ? "" : "opacity-60"
              }`}
            >
              <span
                className={`flex size-9 shrink-0 items-center justify-center rounded-full ${
                  b.earned ? "bg-highlight text-background" : "bg-surface-2 text-ink-muted"
                }`}
              >
                <Icon size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{b.name}</p>
                <p className="text-ink-muted text-xs">{b.hint}</p>
                {b.earnedAt ? (
                  <p className="text-ink-muted mt-1.5 text-[11px]">
                    Earned{" "}
                    {new Date(b.earnedAt).toLocaleDateString("en", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                ) : null}
                {b.earned ? null : (
                  <p className="text-ink-muted mt-1.5 text-[11px] tabular-nums">
                    {b.value} / {b.max}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
