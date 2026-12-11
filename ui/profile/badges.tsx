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
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
            <BadgeMark icon={Icon} earned={b.earned} />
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
  );
}

/** The round mark of a badge: cream when earned, grey with a lock when not. */
export function BadgeMark({
  icon: Icon,
  earned,
  size = "md",
}: {
  icon: typeof Check;
  earned: boolean;
  size?: "md" | "lg";
}) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full ${
        size === "lg" ? "size-11" : "size-9"
      } ${earned ? "bg-highlight text-background" : "bg-surface-2 text-ink-muted"}`}
    >
      <Icon size={size === "lg" ? 20 : 16} />
    </span>
  );
}

export const badgeIcon = (b: Badge) => (b.earned ? ICONS[b.icon] : Lock);
