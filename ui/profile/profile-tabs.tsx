"use client";
import { useState } from "react";
import Link from "next/link";
import { lessonTopic, type LessonSummary, type ProblemSummary } from "@/content/schema";
import type { Badge } from "@/lib/gamify";
import { timeAgo } from "@/lib/time";
import type { ProgressState } from "@/store/types";
import { Level } from "../chai/ui/level";
import { TabPanel, Tabs } from "../primitives";
import { Badges } from "./badges";
import { RecentSubmissions } from "./recent-submissions";
import { isLessonDone } from "@/store/rules";

type Tab = "solved" | "submissions" | "lessons" | "badges";
const NAMES = { easy: "Easy", medium: "Medium", hard: "Hard" } as const;

/** Recent solves, lessons and badges in one card, the way a LeetCode profile lists "Recent AC". */
export function ProfileTabs({
  problems,
  lessons,
  taskCounts,
  state,
  badges,
  now,
}: {
  problems: ProblemSummary[];
  lessons: LessonSummary[];
  taskCounts: number[];
  state: Pick<ProgressState, "problems" | "lessons">;
  badges: Badge[];
  /** The current time in ms, passed in so the render stays pure. */
  now: number;
}) {
  const [tab, setTab] = useState<Tab>("solved");
  const solved = problems
    .filter((p) => state.problems[p.slug]?.solved)
    .map((p) => ({ p, at: state.problems[p.slug]!.solvedAt }))
    .sort((x, y) => (y.at ?? "").localeCompare(x.at ?? ""));
  const lessonsDone = lessons.filter((l, i) => isLessonDone(state.lessons, l.slug, taskCounts[i]!));
  return (
    <section aria-label="Details" className="card-chai overflow-hidden">
      <Tabs
        idPrefix="profile"
        label="Profile details"
        value={tab}
        onChange={setTab}
        className="border-border border-b px-3"
        tabs={[
          {
            id: "solved",
            label: "Recent solves",
            badge: <span className="text-ink-muted text-[10px]">{solved.length}</span>,
          },
          { id: "submissions", label: "Submissions" },
          {
            id: "lessons",
            label: "Lessons",
            badge: (
              <span className="text-ink-muted text-[10px]">
                {lessonsDone.length}/{lessons.length}
              </span>
            ),
          },
          {
            id: "badges",
            label: "Badges",
            badge: (
              <span className="text-ink-muted text-[10px]">
                {badges.filter((b) => b.earned).length}/{badges.length}
              </span>
            ),
          },
        ]}
      />
      <div className="p-4 sm:p-5">
        <TabPanel idPrefix="profile" id="solved" active={tab === "solved"} className="outline-none">
          {solved.length === 0 ? (
            <p className="text-ink-muted text-sm">
              Nothing solved yet. Your solved problems show up here, newest first.
            </p>
          ) : (
            <ul className="divide-border divide-y">
              {solved.slice(0, 12).map(({ p, at }) => (
                <li key={p.slug} className="flex items-center gap-3 py-2.5 text-sm">
                  <Link
                    href={`/problems/${p.slug}`}
                    className="hover:text-brand min-w-0 flex-1 truncate transition-colors"
                  >
                    {p.id}. {p.title}
                  </Link>
                  <Level level={NAMES[p.difficulty]} className="hidden sm:inline-flex" />
                  <span className="text-ink-muted w-28 shrink-0 text-right text-xs">
                    {at ? timeAgo(at, now) : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </TabPanel>
        <TabPanel
          idPrefix="profile"
          id="submissions"
          active={tab === "submissions"}
          className="outline-none"
        >
          {tab === "submissions" ? (
            <RecentSubmissions problems={problems} lessons={lessons} />
          ) : null}
        </TabPanel>
        <TabPanel
          idPrefix="profile"
          id="lessons"
          active={tab === "lessons"}
          className="outline-none"
        >
          <ul className="divide-border grid gap-x-8 sm:grid-cols-2">
            {lessons.map((l, i) => {
              const done = state.lessons[l.slug]?.length ?? 0;
              const total = taskCounts[i]!;
              return (
                <li
                  key={l.slug}
                  className="border-border flex items-center justify-between gap-3 border-b py-2.5 text-sm"
                >
                  <Link
                    href={`/learn/${l.slug}`}
                    className="hover:text-brand min-w-0 truncate transition-colors"
                  >
                    {lessonTopic(l)}
                  </Link>
                  <span
                    className={`text-xs tabular-nums ${done >= total ? "text-success" : "text-ink-muted"}`}
                  >
                    {done >= total ? "Done" : `${done}/${total}`}
                  </span>
                </li>
              );
            })}
          </ul>
        </TabPanel>
        <TabPanel idPrefix="profile" id="badges" active={tab === "badges"} className="outline-none">
          <Badges badges={badges} />
        </TabPanel>
      </div>
    </section>
  );
}
