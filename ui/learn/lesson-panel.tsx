"use client";
import { useState } from "react";
import Link from "next/link";
import type {
  InterviewQuestion,
  LessonSummary,
  ProblemSummary,
  PublicLesson,
} from "@/content/schema";
import { TabPanel, Tabs } from "../primitives";
import { CodeBlock, Prose } from "../code-text";
import { SubmissionsList } from "../submissions-list";
import { LessonTasks } from "./lesson-tasks";
import { LessonDone } from "./lesson-done";

type Tab = "learn" | "try" | "submissions";

/** The left panel of a lesson: a Learn tab with the teaching and a Try it tab with the tasks. */
export function LessonPanel({
  lesson,
  total,
  doneTasks,
  active,
  onPickTask,
  passedTask,
  practice,
  interview,
  next,
}: {
  lesson: PublicLesson;
  total: number;
  doneTasks: number[];
  active: number;
  onPickTask: (i: number) => void;
  /** The task the last check passed, if it did. */
  passedTask: number | null;
  practice: ProblemSummary[];
  /** The interview questions about this lesson's topic (listed with answers on the Interview page). */
  interview: InterviewQuestion[];
  next?: LessonSummary;
}) {
  const [tab, setTab] = useState<Tab>("learn");
  const finished = doneTasks.length >= lesson.tasks.length;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="px-4 pt-4">
        <p className="text-ink-muted text-xs">
          Lesson {lesson.id} of {total}
        </p>
        <h1 className="mt-1 text-xl leading-tight font-medium sm:text-2xl">{lesson.title}</h1>
      </header>
      <Tabs
        idPrefix="lesson"
        label="Lesson"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "learn", label: "Learn" },
          {
            id: "try",
            label: "Try it",
            badge: (
              <span className="text-ink-muted text-[10px]">
                {doneTasks.length}/{lesson.tasks.length}
              </span>
            ),
          },
          { id: "submissions", label: "Submissions" },
        ]}
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <TabPanel
          idPrefix="lesson"
          id="learn"
          active={tab === "learn"}
          className="flex flex-col gap-5 outline-none"
        >
          {lesson.intro.map((s, i) => (
            <article key={s.title} className="flex flex-col gap-2" data-testid="lesson-section">
              <h2 className="text-sm font-medium">
                <span className="text-ink-muted mr-1.5 font-mono text-xs">{i + 1}.</span>
                {s.title}
              </h2>
              <Prose text={s.body} className="text-sm leading-relaxed" />
              {s.example ? <CodeBlock code={s.example} /> : null}
            </article>
          ))}
          {interview.length ? (
            <article className="flex flex-col gap-2" data-testid="lesson-interview">
              <h2 className="text-sm font-medium">Interviewers ask</h2>
              <ul className="flex flex-col gap-1.5">
                {interview.map((q) => (
                  <li key={q.id} className="text-sm leading-relaxed">
                    <Prose text={q.question} />
                  </li>
                ))}
              </ul>
              <Link
                href={`/interview#${lesson.slug}`}
                className="hover:text-brand text-ink-muted w-fit text-xs transition-colors duration-200"
              >
                See the answers
              </Link>
            </article>
          ) : null}
          <p className="text-ink-muted text-xs">
            Edit the query and the canvas follows. Ready? Open Try it.
          </p>
          <LessonDone practice={practice} next={next} complete={false} />
        </TabPanel>
        <TabPanel
          idPrefix="lesson"
          id="try"
          active={tab === "try"}
          className="flex flex-col gap-3 outline-none"
        >
          <p className="text-ink-muted text-xs">Pick any task, write the query, press Check.</p>
          <LessonTasks
            tasks={lesson.tasks}
            doneTasks={doneTasks}
            active={active}
            onPick={onPickTask}
          />
          {passedTask !== null ? (
            <p role="status" className="text-success text-sm" data-testid="task-pass">
              Task {passedTask + 1} done.
            </p>
          ) : null}
          {finished ? <LessonDone practice={practice} next={next} complete /> : null}
        </TabPanel>
        <TabPanel
          idPrefix="lesson"
          id="submissions"
          active={tab === "submissions"}
          className="outline-none"
        >
          {tab === "submissions" ? <SubmissionsList kind="lesson" slug={lesson.slug} /> : null}
        </TabPanel>
      </div>
    </div>
  );
}
