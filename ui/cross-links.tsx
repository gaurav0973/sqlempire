import Link from "next/link";
import { ArrowUpRight } from "./icons";

type Page = "learn" | "practice" | "interview" | "theory";

/** What each page is for, in one line. The explainers and the closing cards both read from here. */
const PAGES: Record<Page, { href: string; name: string; blurb: string }> = {
  learn: { href: "/learn", name: "Learn", blurb: "Short lessons, one idea each." },
  practice: { href: "/problems", name: "Practice", blurb: "LeetCode's Top SQL 50, on the canvas." },
  theory: {
    href: "/theory",
    name: "Theory",
    blurb: "Keys, ACID, indexes and scaling, with no queries.",
  },
  interview: {
    href: "/interview",
    name: "Catches",
    blurb: "The query questions interviewers ask, each tied to a lesson.",
  },
};

const linkClass = "hover:text-brand text-foreground underline underline-offset-4 transition-colors";

/** One line under a page title that says how this page differs from its neighbours. */
export function PageExplainer({ page }: { page: "practice" | "interview" | "theory" }) {
  return (
    <p className="text-ink-muted mx-auto max-w-3xl text-xs sm:text-center sm:text-sm">
      {page === "practice" ? (
        <>
          Not sure where to start? Each section links to the lesson that teaches it. For questions
          without a query, see{" "}
          <Link href="/theory" className={linkClass}>
            Theory
          </Link>
          .
        </>
      ) : page === "interview" ? (
        <>
          These are about queries. For keys, ACID and indexes, see{" "}
          <Link href="/theory" className={linkClass}>
            Theory
          </Link>
          ; to solve problems, go to{" "}
          <Link href="/problems" className={linkClass}>
            Practice
          </Link>
          .
        </>
      ) : (
        <>
          These are not queries. For query questions, see{" "}
          <Link href="/interview" className={linkClass}>
            Catches
          </Link>
          ; to solve problems, go to{" "}
          <Link href="/problems" className={linkClass}>
            Practice
          </Link>
          .
        </>
      )}
    </p>
  );
}

/** A closing card at the foot of a page, pointing to the other pages. */
export function ClosingCard({ page }: { page: "practice" | "interview" | "theory" }) {
  const others = (Object.keys(PAGES) as Page[]).filter((p) => p !== page);
  return (
    <section aria-label="Where next" className="card-chai mt-12 p-5" data-testid="closing-card">
      <p className="text-sm font-medium">Where next</p>
      <ul className="mt-3 grid gap-3 sm:grid-cols-3">
        {others.map((p) => (
          <li key={p}>
            <Link
              href={PAGES[p].href}
              className="group hover:text-brand inline-flex items-center gap-1 text-sm underline underline-offset-4"
            >
              {PAGES[p].name} <ArrowUpRight size={12} />
            </Link>
            <p className="text-ink-muted mt-0.5 text-xs">{PAGES[p].blurb}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
