"use client";
import { useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { useAuth, useClerk, useUser } from "@clerk/nextjs";
import { lessonTopic, SECTIONS, type LessonSummary, type ProblemSummary } from "@/content/schema";
import {
  activeDaysIn,
  currentStreak,
  dayTotal,
  localDay,
  longestStreak,
  recentDays,
  addDays,
} from "@/lib/streak";
import { badgesFor, statsFor, withSaved } from "@/lib/gamify";
import { isLessonDone, nextStep, solvedCount } from "@/store/rules";
import { useHydrateProgress, useProgress } from "@/store/use-progress";
import { buttonClass } from "../button-class";
import { Level } from "../chai/ui/level";
import { Progress } from "../chai/ui/progress";
import { ArrowUpRight } from "../icons";
import { ActivityGraph } from "./activity-graph";
import { Badges } from "./badges";
import { useSavedBadges } from "./use-saved-badges";

const levelName = { easy: "Easy", medium: "Medium", hard: "Hard" } as const;

/** Today's date in the learner's own time zone. The server renders without it, so nothing mismatches. */
const useToday = () =>
  useSyncExternalStore(
    () => () => {},
    () => localDay(),
    () => null,
  );

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "Today", "Yesterday", or a short date, for the recent list. */
function dayName(day: string, today: string) {
  if (day === today) return "Today";
  if (day === addDays(today, -1)) return "Yesterday";
  return new Date(`${day}T12:00:00`).toLocaleDateString("en", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

/** What a day's counts say, in words: "2 submissions, 1 solve". */
function dayWords(a: { attempts: number; solves: number; tasks: number }) {
  return [
    a.attempts ? plural(a.attempts, "submission") : "",
    a.solves ? plural(a.solves, "solve") : "",
    a.tasks ? plural(a.tasks, "lesson task") : "",
  ]
    .filter(Boolean)
    .join(", ");
}

function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="card-chai flex flex-col p-4">
      <span className="text-ink-muted text-xs">{label}</span>
      <span className="font-montserrat mt-1 text-3xl font-medium tabular-nums">{value}</span>
      {hint ? <span className="text-ink-muted mt-1 text-xs">{hint}</span> : null}
    </div>
  );
}

/** The signed-in learner's page: who they are, their streak, a year of activity, and how far they are. */
export function ProfileView({
  problems,
  lessons,
  taskCounts,
}: {
  problems: ProblemSummary[];
  lessons: LessonSummary[];
  taskCounts: number[];
}) {
  useHydrateProgress();
  const { user } = useUser();
  const { isSignedIn } = useAuth();
  const { openUserProfile } = useClerk();
  const hydrated = useProgress((s) => s.hydrated);
  const state = useProgress((s) => s.state);
  const synced = useProgress((s) => s.backend?.kind === "remote");
  const degraded = useProgress((s) => s.degradedReason);
  const today = useToday();

  const ready = hydrated && today !== null;
  const name = user?.fullName ?? user?.username ?? user?.primaryEmailAddress?.emailAddress ?? "You";

  const slugs = problems.map((p) => p.slug);
  const solved = solvedCount(slugs, state);
  const lessonsDone = lessons.filter((l, i) =>
    isLessonDone(state.lessons, l.slug, taskCounts[i]!),
  ).length;
  const streak = ready ? currentStreak(state.activity, today) : 0;
  const best = ready ? longestStreak(state.activity) : 0;
  const active = ready ? activeDaysIn(state.activity, today, 365) : 0;
  const actions = Object.values(state.activity).reduce((n, a) => n + dayTotal(a), 0);
  const todayCount = ready ? dayTotal(state.activity[today]) : 0;
  const recent = ready ? recentDays(state.activity, today) : [];

  const stats = ready
    ? statsFor(
        problems,
        lessons.map((l) => l.slug),
        taskCounts,
        state,
        today,
      )
    : null;

  const saved = useSavedBadges(today, synced);
  const badges = stats ? withSaved(badgesFor(stats), saved) : null;

  const step = nextStep(lessons, taskCounts, slugs, state);
  const next =
    step.kind === "lesson"
      ? {
          href: `/learn/${lessons[step.index]!.slug}`,
          label: `Continue: ${lessonTopic(lessons[step.index]!)}`,
        }
      : step.kind === "problem"
        ? {
            href: `/problems/${step.slug}`,
            label: `Continue: ${problems.find((p) => p.slug === step.slug)!.title}`,
          }
        : { href: "/learn", label: "Start learning" };

  return (
    <div className="mx-auto w-full max-w-6xl p-6 sm:p-12">
      <header className="flex flex-wrap items-center gap-4">
        {user?.hasImage ? (
          // Clerk serves the photo from its own host; a plain img avoids allow-listing it for next/image.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.imageUrl}
            alt=""
            width={56}
            height={56}
            className="border-card-edge size-14 shrink-0 rounded-full border object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="font-montserrat border-card-edge flex size-14 shrink-0 items-center justify-center rounded-full border text-xl font-medium"
          >
            {name.slice(0, 1).toUpperCase()}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-medium sm:text-3xl">{name}</h1>
          <p className="text-ink-muted text-sm" aria-live="polite">
            {!ready
              ? "Loading your progress"
              : isSignedIn && !synced
                ? "Syncing with your account"
                : "Your progress is saved to your account"}
          </p>
        </div>
        <button type="button" onClick={() => openUserProfile()} className={buttonClass("outline")}>
          Manage account
        </button>
      </header>

      {degraded ? (
        <p role="status" className="text-warning mt-4 text-sm">
          {degraded}
        </p>
      ) : null}

      <section
        aria-label="Today"
        className="card-chai mt-8 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
      >
        <div className="min-w-0">
          <p className="text-ink-muted text-xs">Today</p>
          <h2 className="font-montserrat mt-1 text-2xl font-medium tracking-tight sm:text-3xl">
            {!ready
              ? "Loading"
              : todayCount > 0
                ? streak > 1
                  ? `Day ${streak} of your streak`
                  : "You are on the board today"
                : streak > 0
                  ? `Keep your ${plural(streak, "day")} streak alive`
                  : "Start your streak today"}
          </h2>
          <p className="text-ink-muted mt-1 text-sm">
            {!ready
              ? ""
              : todayCount > 0
                ? `${plural(todayCount, "action")} so far. Come back tomorrow to keep it going.`
                : "One lesson task or one submitted query is enough to light up today."}
          </p>
        </div>
        <Link
          href={next.href}
          className={`${buttonClass("solid")} shrink-0 self-start sm:self-center`}
        >
          {next.label} <ArrowUpRight size={16} className="-ml-1" />
        </Link>
      </section>

      <section aria-label="Streak" className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat
          label="Current streak"
          value={ready ? plural(streak, "day") : "-"}
          hint={
            ready && streak === 0
              ? "Do one thing today to start"
              : "Keeps going if you come back tomorrow"
          }
        />
        <Stat label="Longest streak" value={ready ? plural(best, "day") : "-"} />
        <Stat label="Active days" value={ready ? active : "-"} hint="In the last year" />
        <Stat
          label="Actions"
          value={ready ? actions : "-"}
          hint="Submissions, solves and lesson tasks"
        />
      </section>

      <section aria-labelledby="graph" className="card-chai mt-6 p-4 sm:p-5">
        <h2 id="graph" className="text-lg font-medium">
          {ready ? `${plural(active, "active day")} in the last year` : "Activity"}
        </h2>
        <div className="mt-4">
          {ready ? (
            <ActivityGraph activity={state.activity} today={today} />
          ) : (
            <div
              className="bg-surface-2 h-32 animate-pulse rounded-lg"
              aria-label="Loading activity"
            />
          )}
        </div>
        {ready && actions === 0 ? (
          <p className="text-ink-muted mt-3 text-sm">
            Nothing yet. Finish a lesson task or submit a query, and today lights up.
          </p>
        ) : null}
        {recent.length > 0 ? (
          <div className="border-border mt-4 border-t pt-4">
            <h3 className="text-sm font-medium">Recent days</h3>
            <ul className="mt-2 flex flex-col gap-1.5">
              {recent.map((r) => (
                <li key={r.day} className="flex items-baseline justify-between gap-3 text-sm">
                  <span>{dayName(r.day, today!)}</span>
                  <span className="text-ink-muted text-right text-xs">{dayWords(r.activity)}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      {badges ? (
        <div className="mt-6">
          <Badges badges={badges} />
        </div>
      ) : null}

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <section aria-labelledby="problems-h" className="card-chai p-4 sm:p-5">
          <h2 id="problems-h" className="text-lg font-medium">
            Problems
          </h2>
          <p className="text-ink-muted mt-1 text-sm tabular-nums">
            {solved} of {problems.length} solved
          </p>
          <Progress
            value={solved}
            max={problems.length}
            className="mt-2"
            aria-label="Problems solved"
          />
          <ul className="mt-4 flex flex-col gap-3">
            {(["easy", "medium", "hard"] as const).map((d) => {
              const all = problems.filter((p) => p.difficulty === d);
              const done = all.filter((p) => state.problems[p.slug]?.solved).length;
              return (
                <li key={d} className="flex items-center gap-3 text-sm">
                  <Level level={levelName[d]} className="w-20" />
                  <Progress
                    value={done}
                    max={all.length || 1}
                    className="flex-1"
                    aria-label={`${levelName[d]} solved`}
                  />
                  <span className="text-ink-muted w-12 text-right text-xs tabular-nums">
                    {done}/{all.length}
                  </span>
                </li>
              );
            })}
          </ul>
          <ul className="border-border mt-4 flex flex-col gap-2 border-t pt-4">
            {SECTIONS.map((s) => {
              const all = problems.filter((p) => p.section === s.id);
              const done = all.filter((p) => state.problems[p.slug]?.solved).length;
              return (
                <li key={s.id} className="flex items-center justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate">{s.name}</span>
                  <span className="text-ink-muted text-xs tabular-nums">
                    {done}/{all.length}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-labelledby="lessons-h" className="card-chai flex flex-col p-4 sm:p-5">
          <h2 id="lessons-h" className="text-lg font-medium">
            Lessons
          </h2>
          <p className="text-ink-muted mt-1 text-sm tabular-nums">
            {lessonsDone} of {lessons.length} complete
          </p>
          <Progress
            value={lessonsDone}
            max={lessons.length}
            className="mt-2"
            aria-label="Lessons complete"
          />
          <ul className="mt-4 flex max-h-72 flex-col gap-2 overflow-y-auto">
            {lessons.map((l, i) => {
              const done = state.lessons[l.slug]?.length ?? 0;
              const total = taskCounts[i]!;
              return (
                <li key={l.slug} className="flex items-center justify-between gap-3 text-sm">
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
        </section>
      </div>
    </div>
  );
}
