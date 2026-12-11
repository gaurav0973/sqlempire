# Profile

`/profile` is the signed-in learner's own page (`app/profile/page.tsx`, `ui/profile/`). It is not indexed.

## What it shows

- **Badges** (`badges.tsx`): 16 of them, earned ones in the cream highlight and the rest locked with how
  close they are (for example 3 / 10).

- Their name and a "Manage account" button (Clerk's account dialog).
- **Current streak, longest streak, active days in the last year, and total actions.**
- **A year of activity:** one square per day, one column per week (Sunday on top), newest on the right, in
  four strengths of the cream highlight (never orange, see [design.md](./design.md)). Hover a square for the
  day and its count. On a narrow screen it starts scrolled to today.
- Problems solved, by difficulty and by section; lessons complete; and a Continue button that follows the
  same "where next" rule as the home page.
- A notice when syncing with the account has failed (`degradedReason`), and "Syncing with your account" until
  the account's progress has loaded.

## Where the data comes from

The same progress store as everywhere else, so the page needs no API call of its own. The numbers are the
merge of this browser and the account ([database.md](./database.md)).

## Streak rules (`lib/streak.ts`, tested)

- A **day** is the learner's own calendar day, as `YYYY-MM-DD`. All date arithmetic goes through UTC, so
  daylight saving never skips or repeats a day.
- A day is **active** if it has any submission, first solve or first lesson-task pass.
- The **current streak** counts back from today, and if today has nothing yet it counts back from yesterday,
  so opening the site in the morning does not show 0. It is 0 once a whole day is missed.
- A day's level on the graph comes from fixed steps on its total (1 to 2, 3 to 5, 6 to 9, 10 or more), so the
  same effort always looks the same.

## Limits

- Streaks are self-reported by the browser (the server checks only that a day is a real date, not in the
  future and after 2020). It is a motivation tool, not a proof.
- Two devices on the same day are merged by taking the larger count, not the sum, so counts can read a little
  low. The days themselves are never lost.
- Activity started being recorded when this shipped; earlier solves have no days.

## Badges (`lib/gamify.ts`, tested)

Badges are worked out from the progress a learner has. `GET /api/profile` works them out on the server from
the database and saves each one the first time it is earned, with the date (`user_badges`). A saved badge
stays earned, and shows "Earned 11 Dec 2026", even if the rules change later. Until the server answers (or
if it cannot be reached) the page shows the badges worked out from this browser's progress.

- **The list:** solves (1, 10, 25, 50), a hard problem, ten solves without a hint, a cleared section and all
  sections, a finished lesson and all lessons, 50 lesson tasks, streaks of 3, 7 and 30 days, and 100 actions.
- **Look:** it follows the ChaiUI rules, so earned badges use the cream highlight and locked ones show how
  close they are (3 / 10). Nothing is orange or a coloured pill.
- There are no levels or XP: they were tried and removed. The profile's other numbers are the streaks and
  counts above.
