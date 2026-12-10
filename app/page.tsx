import Link from "next/link";
import demo from "@/content/generated/demo.json";
import { getLessonSummaries, getProblem, getSummaries, loadLessons } from "@/content/loader";
import { SECTIONS } from "@/content/schema";
import { buildFlow } from "@/visualizer/flow";
import type { Stage } from "@/visualizer/types";
import { Backdrop } from "@/ui/chai/backdrop";
import { AnimatedBadge } from "@/ui/chai/blocks/animated-badge";
import {
  CtaPanel,
  FeatureBento,
  Footer,
  SectionHead,
  StatStrip,
  type Feature,
} from "@/ui/chai/blocks/landing";
import { LandingDemo } from "@/ui/landing-demo";
import { HomeActions } from "@/ui/home-actions";
import { Reveal } from "@/ui/reveal";
import { ChevronDown } from "@/ui/icons";

const STEPS = [
  {
    title: "Write a query",
    body: "Type in an editor that knows the tables: completion offers columns, aliases and functions as you go.",
  },
  {
    title: "Watch it run",
    body: "SQL runs FROM and JOIN first, then WHERE, GROUP BY, HAVING, SELECT, ORDER BY. Each clause becomes a table on the canvas, and rows fly from one to the next.",
  },
  {
    title: "Check your answer",
    body: "Submit and see exactly what differs: missing rows, extra rows, wrong columns or order, as a diff.",
  },
];

const FEATURES: Feature[] = [
  {
    title: "Learn from zero",
    description: "Short lessons on a tiny database, each with tasks that check themselves.",
    tone: "blue",
    link: { label: "Start a lesson", href: "/learn" },
  },
  {
    title: "Answers carry over",
    description: "Same tables, columns and expected output as LeetCode's Top SQL 50.",
    tone: "purple",
    link: { label: "See the problems", href: "/problems" },
  },
  {
    title: "A canvas, not a log",
    description: "Zoom, pan, replay the run step by step, or go full screen.",
    tone: "amber",
  },
  {
    title: "Hints in three steps",
    description: "Each says a little more. The third is the answer.",
  },
  {
    title: "Concepts on hand",
    description: "One short note per SQL idea, on every problem that uses it.",
  },
  {
    title: "Friendly errors",
    description: "A typo in a column name comes back with the name you meant.",
  },
  {
    title: "Nothing to install",
    description: "SQLite runs right in your browser, so every query answers instantly.",
  },
];

const FAQ = [
  {
    q: "Will my answers work on LeetCode?",
    a: "Yes, for these problems. The site runs SQLite, and MySQL's DATEDIFF, DATE_FORMAT, IF and CONCAT are added on top. One difference to know: SQLite drops the fraction when dividing two integers, so multiply by 1.0 first.",
  },
  {
    q: "Is this part of LeetCode?",
    a: "No. The problem list follows LeetCode's Top SQL 50 study plan, but the statements and sample data are written for this site, and each problem links to the original.",
  },
  {
    q: "Where is my progress saved?",
    a: "In this browser's local storage. Clearing site data resets it, and it does not follow you to another device.",
  },
  {
    q: "What do I need to know first?",
    a: "Nothing. Lesson 1 starts with what a table is.",
  },
];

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
        {/* Hero: one central element, the product itself. */}
        <section className="flex flex-col items-start gap-y-4">
          <AnimatedBadge>LeetCode Top SQL 50, visualized</AnimatedBadge>
          <h1 className="text-[42px] font-semibold tracking-tight max-md:leading-11 md:text-6xl lg:text-7xl">
            Watch your SQL run
          </h1>
          <p className="max-w-3xl text-base text-neutral-700 md:text-xl dark:text-neutral-400">
            Learn SQL from the first query, then practise on real interview problems, with a canvas
            that shows <span className="highlight">every step your query takes</span>.
          </p>
          <HomeActions
            lessons={lessons}
            taskCounts={loadLessons().map((l) => l.tasks.length)}
            problems={problems}
          />
        </section>

        <section className="mt-10 sm:mt-14" aria-label={`A real run: ${demo.title}`}>
          <LandingDemo
            sql={demo.sql}
            flow={demoFlow}
            title={`Problem ${demoProblem.id} · ${demo.title}`}
            href={`/problems/${demo.slug}`}
          />
        </section>

        <Reveal className="mt-14 sm:mt-20">
          <StatStrip
            stats={[
              { value: String(problems.length), label: "problems, easy to hard" },
              { value: String(SECTIONS.length), label: "sections, from SELECT to regex" },
              { value: String(lessons.length), label: "lessons, with more coming" },
              { value: "0", label: "sign-ups needed" },
            ]}
          />
        </Reveal>

        <Reveal className="mt-20 sm:mt-28">
          <section aria-labelledby="how">
            <SectionHead id="how" title="How it works">
              Every problem is three panels: the task, the canvas and the editor.{" "}
              <span className="highlight">The canvas is the point</span>.
            </SectionHead>
            <ol className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
              {STEPS.map((s, i) => (
                <li key={s.title} className="card-chai flex flex-col gap-3 p-6">
                  <span className="font-montserrat text-ink-muted text-sm font-medium tabular-nums">
                    0{i + 1}
                  </span>
                  <h3 className="font-montserrat text-lg font-semibold">{s.title}</h3>
                  <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-400">
                    {s.body}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </Reveal>

        <Reveal className="mt-20 sm:mt-28">
          <section aria-labelledby="inside">
            <SectionHead id="inside" title="What's inside">
              Built around <span className="highlight">seeing the query</span>, with nothing in the
              way: no XP, no streaks, no paywall.
            </SectionHead>
            <FeatureBento features={FEATURES} />
          </section>
        </Reveal>

        <Reveal className="mt-20 sm:mt-28">
          <section aria-labelledby="sections">
            <SectionHead id="sections" title="Seven sections of practice">
              Every problem is open. Take them in order, or{" "}
              <span className="highlight">jump to a topic</span>.
            </SectionHead>
            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {SECTIONS.map((s) => {
                const list = problems.filter((p) => p.section === s.id);
                return (
                  <Link
                    key={s.id}
                    href={`/problems/${list[0]!.slug}`}
                    className="card-chai group flex flex-col p-4 sm:opacity-90 sm:hover:opacity-100"
                  >
                    <span className="text-ink-muted text-xs tabular-nums">
                      {list[0]!.id} to {list[list.length - 1]!.id}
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
                  With what you&apos;ve solved
                </span>
              </Link>
            </div>
          </section>
        </Reveal>

        <Reveal className="mt-20 sm:mt-28">
          <section aria-labelledby="faq">
            <SectionHead id="faq" title="Questions" />
            <div className="card-chai divide-border mt-8 divide-y overflow-hidden">
              {FAQ.map((f) => (
                <details key={f.q} className="group">
                  <summary className="hover:bg-surface-2/60 flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-medium transition-colors sm:text-base [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <ChevronDown
                      size={16}
                      className="text-ink-muted shrink-0 transition-transform duration-200 group-open:rotate-180"
                    />
                  </summary>
                  <p className="px-5 pb-4 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
                    {f.a}
                  </p>
                </details>
              ))}
            </div>
          </section>
        </Reveal>

        <Reveal className="mt-20 sm:mt-28">
          <CtaPanel
            heading="Your first query takes a minute"
            tagline="It is free. Start with lesson 1, or open any problem."
            action={{ label: "Start learning", href: "/learn" }}
          />
        </Reveal>
      </div>
      <Footer
        logo={<span className="font-onest text-xl font-medium tracking-tight">SQL Empire</span>}
        tagline="Visual SQL practice, from the first query"
        sections={[
          {
            title: "Learn",
            links: [
              { label: "All lessons", href: "/learn" },
              ...lessons.map((l) => ({
                label: l.title.split(":")[0]!,
                href: `/learn/${l.slug}`,
              })),
            ],
          },
          {
            title: "Practice",
            links: [
              { label: "All problems", href: "/problems" },
              { label: "First problem", href: `/problems/${problems[0]!.slug}` },
            ],
          },
          {
            title: "Source",
            links: [
              {
                label: "Top SQL 50 on LeetCode",
                href: "https://leetcode.com/studyplan/top-sql-50/",
                external: true,
              },
            ],
          },
        ]}
      />
    </div>
  );
}
