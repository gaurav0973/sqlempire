# Overview

## Goal

Someone working through LeetCode's Top SQL 50 opens a problem, writes a query and **watches it run**: the
data moves through each clause in SQL's logical order, on a canvas with a table per clause. The visualizer
is the product; the problem text, checking and progress exist to put a learner in front of it with a real
problem. Before the problems, a short Learn track teaches the basics on the same canvas. Two more pages help with
interviews: [Theory](./theory.md) (keys, ACID, indexes, scaling) and [Catches](./interview.md) (the query questions interviewers use to trip people up).

Live at sqlempire.mauryai.ai. The name "SQL Empire" is kept for now; the empire theme is gone.

## Scope

- Sign-in with Clerk is required for everything except the home page ([auth.md](./auth.md)). No payments yet.
- SQL runs only in the browser ([engine.md](./engine.md)).
- Progress is saved to the learner's account in Neon, and mirrored in the browser so the screens never wait ([progress.md](./progress.md), [database.md](./database.md)).
- Light gamification, on the profile page only ([profile.md](./profile.md)): badges, and a daily streak with
  a year of activity. Elsewhere it stays plain: solved ticks and per-section
  counts. No map or locks; every problem is open to a signed-in learner.

## Definition of done

A learner signs in, picks any of the 50 problems, writes a query, watches every step of it run,
submits it, sees specific feedback, and has it marked solved and saved to their account, on desktop and on
mobile. The build fails if any content file is invalid or any reference solution disagrees. The site
deploys with one command.

## History

The original brief (2026) was 50 original, empire-themed levels with soldiers, a territory map, XP and
ranks from Soldier to Emperor, in maroon, gold and parchment. In December 2026 it changed:

| Before | Now |
| --- | --- |
| 50 original levels plus a tutorial | The 50 LeetCode Top SQL 50 problems, same tables and outputs |
| Empire story per level | Plain statement in our own words |
| Map, unlocks, XP, ranks, streak, stars | Solved ticks and per-section counts, with badges and a streak on the profile page only |
| Maroon, gold and parchment | ChaiUI ([design.md](./design.md)) |
| A step-by-step player under a stepper | The three-panel canvas workspace ([workspace.md](./workspace.md)) |

The milestones since then are in [roadmap.md](./roadmap.md).
