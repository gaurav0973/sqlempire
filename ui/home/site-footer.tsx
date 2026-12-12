import Link from "next/link";
import { VisitCount } from "./visit-count";

const LINKS = [
  { label: "Learn", href: "/learn" },
  { label: "Practice", href: "/problems" },
  { label: "Theory", href: "/theory" },
  { label: "Catches", href: "/interview" },
] as const;

/** One slim line: the name and tagline, the main links, and the source of the problem list. */
export function SiteFooter() {
  return (
    <footer className="border-border text-ink-muted mt-auto border-t">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-6 py-4 text-xs sm:px-12">
        <p>
          <span className="font-onest text-foreground text-sm font-medium tracking-tight">
            SQL Empire
          </span>
          <span className="ml-2 hidden sm:inline">Visual SQL practice, from the first query</span>
        </p>
        <VisitCount />
        <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-brand transition-colors">
              {l.label}
            </Link>
          ))}
          <a
            href="https://leetcode.com/studyplan/top-sql-50/"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-brand transition-colors"
          >
            Top SQL 50 on LeetCode<span className="sr-only"> (opens in a new tab)</span>
          </a>
        </nav>
      </div>
    </footer>
  );
}
