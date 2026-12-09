"use client";
import { useEffect } from "react";
import Link from "next/link";
import { useProgress } from "@/store/use-progress";

/** "12 / 50 solved" in the header. Also hydrates the progress store on first mount. */
export function ProgressStatus({ total }: { total: number }) {
  const hydrate = useProgress((s) => s.hydrate);
  const hydrated = useProgress((s) => s.hydrated);
  const solved = useProgress((s) => Object.values(s.state.problems).filter((p) => p.solved).length);
  useEffect(() => {
    void hydrate();
  }, [hydrate]);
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
