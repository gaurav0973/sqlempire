import Link from "next/link";
import demo from "@/content/generated/demo.json";
import { DEMO_GLOSS } from "@/content/home";
import {
  getLessonSummaries,
  getProblem,
  getSummaries,
  loadInterview,
  loadLessons,
  loadTheory,
} from "@/content/loader";
import { SECTIONS } from "@/content/schema";
import { tableShapes } from "@/content/tables";
import { buildFlow } from "@/visualizer/flow";
import type { Stage } from "@/visualizer/types";
import { Backdrop } from "@/ui/chai/backdrop";
import { AnimatedBadge } from "@/ui/chai/blocks/animated-badge";
import { CtaPanel, StatStrip } from "@/ui/chai/blocks/landing";
import { HomeActions } from "@/ui/home/home-actions";
import { Faq, HowItWorks, PracticeSections, WhatsInside } from "@/ui/home/home-sections";
import { LandingDemo } from "@/ui/home/landing-demo";
import { SiteFooter } from "@/ui/home/site-footer";
import { Reveal } from "@/ui/reveal";

/** The homepage: composes the hero, the demo and the sections; the copy lives in content/home.ts. */
export default function Home() {
  const problems = getSummaries();
  const lessons = getLessonSummaries();
  const demoProblem = getProblem(demo.slug)!;
  const demoFlow = buildFlow(demo.stages as unknown as Stage[], tableShapes(demoProblem.tables));
  return (
    <div className="relative">
      <Backdrop />
      <div className="mx-auto w-full max-w-6xl p-6 sm:p-12">
        {/* Hero: one central element, the product itself. */}
        <section className="flex flex-col items-start gap-y-4">
          <AnimatedBadge>LeetCode Top SQL 50, visualised</AnimatedBadge>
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
          <p className="text-ink-muted mt-3 text-sm">
            {DEMO_GLOSS}{" "}
            <Link
              href="/learn/join"
              className="hover:text-foreground text-foreground underline underline-offset-4 transition-colors"
            >
              Joins start in lesson 3
            </Link>
            .
          </p>
        </section>

        <Reveal className="mt-14 sm:mt-20">
          <StatStrip
            stats={[
              { value: String(problems.length), label: "problems, easy to hard" },
              { value: String(SECTIONS.length), label: "sections, from SELECT to regex" },
              { value: String(lessons.length), label: "lessons, from SELECT to DELETE" },
              {
                value: String(loadTheory().length + loadInterview().length),
                label: "interview and theory questions",
              },
            ]}
          />
        </Reveal>

        <Reveal className="mt-20 sm:mt-28">
          <HowItWorks />
        </Reveal>
        <Reveal className="mt-20 sm:mt-28">
          <WhatsInside />
        </Reveal>
        <Reveal className="mt-20 sm:mt-28">
          <PracticeSections problems={problems} />
        </Reveal>
        <Reveal className="mt-20 sm:mt-28">
          <Faq />
        </Reveal>

        <Reveal className="mt-20 sm:mt-28">
          <CtaPanel
            heading="Your first query takes a minute"
            tagline="It is free. Start with lesson 1, or open any problem."
            action={{ label: "Start learning", href: "/learn" }}
          />
        </Reveal>
      </div>
      <SiteFooter />
    </div>
  );
}
