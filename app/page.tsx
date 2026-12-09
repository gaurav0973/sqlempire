import Link from "next/link";
import demo from "@/content/generated/demo.json";
import { getLessonSummaries, getProblem, getSummaries, loadLessons } from "@/content/loader";
import { SECTIONS } from "@/content/schema";
import { buildFlow } from "@/visualizer/flow";
import type { Stage } from "@/visualizer/types";
import { Backdrop } from "@/ui/chai/backdrop";
import { LandingDemo } from "@/ui/landing-demo";
import { HomeActions } from "@/ui/home-actions";

export default function Home() {
  const problems = getSummaries();
  const lessons = getLessonSummaries();
  const demoProblem = getProblem(demo.slug)!;
  const demoFlow = buildFlow(
    demo.stages as unknown as Stage[],
    demoProblem.tables.map((t) => ({
      name: t.name,
      columns: t.columns.map((c) => c.name),
      rows: t.rows,
    })),
  );
  return (
    <div className="relative">
      <Backdrop />
      <div className="mx-auto w-full max-w-6xl p-6 sm:p-12">
        {/* Hero: one central element, the visualizer itself. */}
        <section className="flex flex-col gap-y-2.5 sm:gap-y-4">
          <h1 className="text-[42px] font-semibold tracking-tight max-md:leading-11 md:text-6xl lg:text-7xl">
            Watch your SQL run
          </h1>
          <p className="mt-2 max-w-3xl text-base text-neutral-700 sm:mt-4 md:text-xl dark:text-neutral-400">
            Learn SQL from the first query, then practise on the 50 problems of LeetCode&apos;s Top
            SQL 50. A visualizer shows{" "}
            <span className="highlight">every step your query takes</span>, from the first table to
            the final result.
          </p>
          <HomeActions
            lessons={lessons}
            taskCounts={loadLessons().map((l) => l.tasks.length)}
            problems={problems}
          />
        </section>

        <section className="mt-10 sm:mt-14" aria-label={`Example: ${demo.title}`}>
          <LandingDemo sql={demo.sql} flow={demoFlow} />
          <p className="text-ink-muted mt-2 text-xs">
            A real run of problem 8,{" "}
            <Link
              href={`/problems/${demo.slug}`}
              className="hover:text-brand underline underline-offset-4"
            >
              {demo.title}
            </Link>
            .
          </p>
        </section>

        <section className="mt-16 sm:mt-20" aria-labelledby="two-ways">
          <h2 id="two-ways" className="text-2xl font-medium sm:text-[30px]">
            Learn it, then practise it
          </h2>
          <p className="text-gray-600 sm:text-lg dark:text-gray-300">
            The two sit side by side. Take the lessons in order, or go straight to the problems.
          </p>
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            <Link
              href="/learn"
              className="card-chai group flex flex-col p-5 sm:opacity-90 sm:hover:opacity-100"
            >
              <span className="text-ink-muted text-xs tabular-nums">
                {lessons.length} lessons so far
              </span>
              <span className="font-montserrat group-hover:text-brand mt-1 text-lg font-semibold">
                Learn
              </span>
              <span className="mt-1 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
                Short lessons that build one idea at a time on a tiny database, with the canvas
                running your query and a few tasks that check themselves.
              </span>
              <span className="text-ink-muted mt-3 text-xs">
                {lessons.map((l) => l.title.split(":")[0]).join(", ")}
              </span>
            </Link>
            <Link
              href="/problems"
              className="card-chai group flex flex-col p-5 sm:opacity-90 sm:hover:opacity-100"
            >
              <span className="text-ink-muted text-xs tabular-nums">
                {problems.length} problems
              </span>
              <span className="font-montserrat group-hover:text-brand mt-1 text-lg font-semibold">
                Practice
              </span>
              <span className="mt-1 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
                The LeetCode Top SQL 50, each in a three-panel workspace: the problem, the canvas
                and the editor. Solved problems are ticked, nothing is locked.
              </span>
              <span className="text-ink-muted mt-3 text-xs">
                Select, joins, aggregates, grouping, subqueries, strings
              </span>
            </Link>
          </div>
        </section>

        <section id="sections" className="scroll-mt-20">
          <h2 className="mt-16 text-2xl font-medium sm:mt-20 sm:text-[30px]">
            The seven sections of practice
          </h2>
          <p className="text-gray-600 sm:text-lg dark:text-gray-300">
            Same problems, same table and column names, so{" "}
            <span className="highlight">your answers carry over</span>. No sign-up: progress stays
            in your browser.
          </p>
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {SECTIONS.map((s) => {
              const list = problems.filter((p) => p.section === s.id);
              return (
                <Link
                  key={s.id}
                  href={`/problems/${list[0]!.slug}`}
                  className="card-chai group flex flex-col p-4 sm:opacity-90 sm:hover:opacity-100"
                >
                  <span className="text-ink-muted text-xs tabular-nums">
                    Problems {list[0]!.id} to {list[list.length - 1]!.id}
                  </span>
                  <span className="font-montserrat group-hover:text-brand mt-1 text-base font-semibold">
                    {s.name}
                  </span>
                  <span className="mt-1 text-xs leading-relaxed text-gray-600 dark:text-gray-400">
                    {s.topics}
                  </span>
                </Link>
              );
            })}
            <Link
              href="/problems"
              className="card-chai group flex flex-col justify-center p-4 sm:opacity-90 sm:hover:opacity-100"
            >
              <span className="font-montserrat group-hover:text-brand text-base font-semibold">
                The full list
              </span>
              <span className="mt-1 text-xs text-gray-600 dark:text-gray-400">
                All 50, with what you&apos;ve solved
              </span>
            </Link>
          </div>
        </section>

        <footer className="text-ink-muted relative mt-20 pt-6 text-xs before:absolute before:top-0 before:left-1/2 before:h-px before:w-full before:-translate-x-1/2 before:bg-amber-600 before:[mask-image:linear-gradient(90deg,transparent_0%,black_40%,black_60%,transparent_100%)] before:opacity-10 dark:before:bg-orange-300">
          Problem selection follows LeetCode&apos;s Top SQL 50 study plan; statements and data are
          written for this site. Not affiliated with LeetCode. Queries run on SQLite, in your
          browser.
        </footer>
      </div>
    </div>
  );
}
