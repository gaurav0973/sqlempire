# Overview

## Goal

Someone working through LeetCode's Top SQL 50 opens a problem, writes a query and **watches it run**: the
data moves through each clause in SQL's logical order, on a canvas with a table per clause. The visualizer
is the product; the problem text, checking and progress exist to put a learner in front of it with a real
problem. Before the problems, a short Learn track teaches the basics on the same canvas. Two more pages help with
interviews: [Interview](./interview.md) (query questions) and [Theory](./theory.md) (keys, ACID, indexes, scaling).

Live at sqlempire.mauryai.ai. The name "SQL Empire" is kept for now; the empire theme is gone.

## Scope

- No accounts, no backend, no payments: a fully static site.
- SQL runs only in the browser ([engine.md](./engine.md)).
- Progress stays in the browser ([progress.md](./progress.md)).
- Minimal gamification: solved ticks and per-section counts. No XP, ranks, streaks, map or locks; every
  problem is open.

## Definition of done

A visitor opens the site, picks any of the 50 problems, writes a query, watches every step of it run,
submits it, sees specific feedback, and has it marked solved, without signing up, on desktop and on
mobile. The build fails if any content file is invalid or any reference solution disagrees. The site
deploys with one command.

## History

The original brief (2026) was 50 original, empire-themed levels with soldiers, a territory map, XP and
ranks from Soldier to Emperor, in maroon, gold and parchment. In December 2026 it changed:

| Before | Now |
| --- | --- |
| 50 original levels plus a tutorial | The 50 LeetCode Top SQL 50 problems, same tables and outputs |
| Empire story per level | Plain statement in our own words |
| Map, unlocks, XP, ranks, streak, stars | Solved ticks and per-section counts |
| Maroon, gold and parchment | ChaiUI ([design.md](./design.md)) |
| A step-by-step player under a stepper | The three-panel canvas workspace ([workspace.md](./workspace.md)) |

The milestones since then are in [roadmap.md](./roadmap.md).
