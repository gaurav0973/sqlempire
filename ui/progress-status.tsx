"use client";
import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useProgress } from "@/store/use-progress";

/**
 * "12 / 50 solved" in the header. Also hydrates the progress store on first mount. Hidden on the lesson
 * pages, where it cannot move: lessons have their own task counts.
 */
export function ProgressStatus({ total }: { total: number }) {
  const onLesson = usePathname()?.startsWith("/learn/") ?? false;
  const hydrate = useProgress((s) => s.hydrate);
  const hydrated = useProgress((s) => s.hydrated);
  const solved = useProgress((s) => Object.values(s.state.problems).filter((p) => p.solved).length);
  useEffect(() => {
    void hydrate();
  }, [hydrate]);
  if (onLesson) return null;
  return (
    <Link
      href="/problems"
      className={`text-ink-muted hover:text-foreground hidden items-center gap-1.5 rounded-md px-2 py-1 text-xs transition-[opacity,color] duration-200 sm:inline-flex ${hydrated ? "opacity-100" : "opacity-0"}`}
      aria-label={`${solved} of ${total} problems solved`}
    >
      <span className="font-montserrat text-foreground text-sm font-medium tabular-nums">
        {solved}
      </span>
      / {total} solved
    </Link>
  );
}
