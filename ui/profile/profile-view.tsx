"use client";
import { useSyncExternalStore } from "react";
import { useAuth } from "@clerk/nextjs";
import { lessonTopic, SECTIONS, type LessonSummary, type ProblemSummary } from "@/content/schema";
import { actionsIn, activeDaysIn, currentStreak, localDay, longestStreak } from "@/lib/streak";
import { badgesFor, nextBadge, statsFor, withSaved } from "@/lib/gamify";
import { isLessonDone, nextStep, solvedCount } from "@/store/rules";
import { useHydrateProgress, useProgress } from "@/store/use-progress";
import { ActivityGraph } from "./activity-graph";
import { ProfileSidebar } from "./profile-sidebar";
import { ProfileTabs } from "./profile-tabs";
import { BadgesCard, SolvedCard } from "./solved-card";
import { useSavedBadges } from "./use-saved-badges";

/** Today's date in the learner's own time zone. The server renders without it, so nothing mismatches. */
const useToday = () =>
  useSyncExternalStore(
    () => () => {},
    () => localDay(),
    () => null,
  );

/** The current time, to the minute, so "5 minutes ago" can be worked out without an impure render. */
const useNow = () =>
  useSyncExternalStore(
    () => () => {},
    () => Math.floor(Date.now() / 60000) * 60000,
    () => 0,
  );

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * The signed-in learner's page, laid out like a LeetCode profile: a card on the left (who they are, the
 * main button, a few numbers, each section), and on the right the solved problems, badges, a year of
 * activity, and tabs for recent solves, lessons and badges.
 */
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
  const { isSignedIn } = useAuth();
  const hydrated = useProgress((s) => s.hydrated);
  const state = useProgress((s) => s.state);
  const synced = useProgress((s) => s.backend?.kind === "remote");
  const degraded = useProgress((s) => s.degradedReason);
  const today = useToday();
  const now = useNow();
  const saved = useSavedBadges(today, synced);

  const ready = hydrated && today !== null;
  const slugs = problems.map((p) => p.slug);
  const solved = solvedCount(slugs, state);
  const lessonsDone = lessons.filter((l, i) =>
    isLessonDone(state.lessons, l.slug, taskCounts[i]!),
  ).length;
  const streak = ready ? currentStreak(state.activity, today) : 0;
  const best = ready ? longestStreak(state.activity) : 0;
  const active = ready ? activeDaysIn(state.activity, today, 365) : 0;
  const actions = ready ? actionsIn(state.activity, today, 365) : 0;

  const stats = ready
    ? statsFor(
        problems,
        lessons.map((l) => l.slug),
        taskCounts,
        state,
        today,
      )
    : null;
  const badges = stats ? withSaved(badgesFor(stats), saved) : null;
  const earned = badges?.filter((b) => b.earned) ?? [];
  const recentBadges = [...earned]
    .sort((a, b) => (b.earnedAt ?? "").localeCompare(a.earnedAt ?? ""))
    .slice(0, 4);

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

  const count = (pred: (p: ProblemSummary) => boolean) => {
    const all = problems.filter(pred);
    return { done: all.filter((p) => state.problems[p.slug]?.solved).length, total: all.length };
  };

  return (
    <div className="mx-auto w-full max-w-6xl p-6 sm:px-12 sm:py-8">
      {degraded ? (
        <p role="status" className="text-warning mb-4 text-sm">
          {degraded}
        </p>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <ProfileSidebar
          status={
            !ready
              ? "Loading your progress"
              : isSignedIn && !synced
                ? "Syncing with your account"
                : "Saved to your account"
          }
          next={next}
          rows={[
            { label: "Problems solved", value: `${solved}/${problems.length}` },
            { label: "Lessons complete", value: `${lessonsDone}/${lessons.length}` },
            { label: "Badges", value: badges ? `${earned.length}/${badges.length}` : "-" },
            { label: "Current streak", value: ready ? plural(streak, "day") : "-" },
            { label: "Longest streak", value: ready ? plural(best, "day") : "-" },
          ]}
          sections={SECTIONS.map((s) => ({
            id: s.id,
            name: s.name,
            ...count((p) => p.section === s.id),
          }))}
        />

        <div className="flex min-w-0 flex-col gap-4">
          <div className="grid gap-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <SolvedCard
              solved={solved}
              total={problems.length}
              byLevel={(["easy", "medium", "hard"] as const).map((level) => ({
                level,
                ...count((p) => p.difficulty === level),
              }))}
            />
            <BadgesCard
              earned={earned.length}
              total={badges?.length ?? 0}
              recent={recentBadges}
              next={badges ? nextBadge(badges) : undefined}
            />
          </div>

          <section aria-labelledby="graph" className="card-chai p-4 sm:p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <h2 id="graph" className="text-sm font-medium">
                {ready ? (
                  <>
                    <span className="font-montserrat text-lg tabular-nums">{actions}</span>{" "}
                    {actions === 1 ? "action" : "actions"} in the past year
                  </>
                ) : (
                  "Activity"
                )}
              </h2>
              {ready ? (
                <p className="text-ink-muted flex flex-wrap gap-x-4 text-xs tabular-nums">
                  <span>
                    Total active days: <b className="text-foreground font-medium">{active}</b>
                  </span>
                  <span>
                    Max streak: <b className="text-foreground font-medium">{best}</b>
                  </span>
                  <span>
                    Current streak: <b className="text-foreground font-medium">{streak}</b>
                  </span>
                </p>
              ) : null}
            </div>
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
          </section>

          {ready && badges ? (
            <ProfileTabs
              problems={problems}
              lessons={lessons}
              taskCounts={taskCounts}
              state={state}
              badges={badges}
              now={now}
            />
          ) : (
            <div className="bg-surface-2 h-48 animate-pulse rounded-xl" aria-label="Loading" />
          )}
        </div>
      </div>
    </div>
  );
}
