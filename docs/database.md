# Database

A learner's progress is saved to their account, in Postgres on Neon, through Drizzle. The browser copy stays
the one the screens read, so the site works the same offline and never waits on the network.

## What goes where

| Data | Where | Why |
| --- | --- | --- |
| Problems, lessons, theory, interview and concepts | Files in `content/`, served by the API ([api.md](./api.md)) | Easy to edit, reviewed in git, checked at build time. Content is deliberately **not** in the database |
| Running a query and the canvas | The browser (sql.js) | No server round trip while typing |
| Checking an answer, solutions and hints | **The server** | The browser never has the answers, and a solve cannot be faked |
| Solved, attempts, hints used, last query, lesson tasks passed | **Database**, mirrored in the browser | Follows the learner across devices. Solves and passed tasks are written only by the check routes |
| Every submission (query, verdict, time) | **Database** | The Submissions tab, and a history that is not just counters |
| What they did each day (submissions, solves, lesson tasks) | **Database**, mirrored in the browser | Streaks and the profile graph |
| Badges earned, with the date | **Database** | A badge is never taken away, even if the rules change |
| Layout, theme, playback speed | The browser only | Belongs to a device, not a person |
| Name, email, password, sign-in methods | Clerk | Identity is Clerk's; the database stores only its user id |

## Schema (`db/schema.ts`)

- `users`: `id` (the Clerk user id), `created_at`, `last_seen_at`. A row is created the first time the learner
  saves something, so no webhook is needed.
- `problem_progress`: primary key (`user_id`, `problem_slug`); `solved`, `solved_at`, `attempts`,
  `hints_used` (0 to 3), `last_query` (at most 10 000 characters), `updated_at`.
- `lesson_task_progress`: primary key (`user_id`, `lesson_slug`, `task_index`); `completed_at`. A lesson is
  done when all its tasks have a row, which the app knows from the lesson content.

- `daily_activity`: primary key (`user_id`, `day`); `attempts`, `solves`, `tasks`. `day` is the learner's own local date
  (sent by their browser), so a streak follows their calendar. Counts only go up, and two devices on the same day
  merge by taking the larger value, not the sum.

- `submissions`: `id`, `user_id`, `kind` (`problem` or `lesson`), `slug`, `task` (lessons only), `query`,
  `pass`, `verdict` (the verdict kind, or `error`), `created_at`. Indexed by (`user_id`, `kind`, `slug`,
  `created_at`). Written only by the check routes.
- `user_badges`: primary key (`user_id`, `badge_id`); `earned_at`. Saved by `GET /api/profile` the first
  time a badge is earned.
- `site_settings`: `key` (primary key), `value`, `updated_at`, `updated_by`. Switches an admin sets from the
  dashboard; for now only `announcement`. Not learner data.
- `theory_questions`: `id`, `topic` (a slug from `THEORY_TOPICS`), `question`, `answer`, `example`, `position`.
  Unique on `lower(question)`. Edited on the dashboard; seeded from `content/theory.json`.
- `catch_questions`: `id`, `lesson` (a lesson slug), `kind` (`concept`, `query`, `trap`), `question`, `answer`,
  `example`, `position`. Unique on `lower(question)`. Edited on the dashboard; seeded from `content/interview.json`.
- `admin_audit`: `id`, `admin_id`, `action`, `target`, `detail`, `created_at`. What the admins did from the
  dashboard. Append-only; `target` is not a foreign key, so entries outlive the person they were about.

Every table references `users` with `ON DELETE CASCADE`, so deleting a user removes their progress.
Slugs are not foreign keys because the content is not in the database; the API checks them against
`content/generated/slugs.json` instead (regenerated on every build, and a test fails if it goes stale).

## How the browser and the account stay in step

- Signed out, the browser store is used alone (`store/local-store.ts`).
- On sign-in, `ui/progress-sync.tsx` attaches `SyncedProgressStore` (`store/synced-store.ts`). It loads the
  account's progress and **merges** it with the browser's (`lib/progress-sync.ts`): a solve is never lost,
  counters take the larger value, the earliest solve time wins, and this device's saved query wins. The
  result is written to both sides.
- After that, every change is saved to the browser at once and to the server three seconds later, as
  **only what changed**. Several quick edits become one request.
- The server merges in SQL as well (solved stays solved, counters only go up, a missing query does not erase
  a saved one), so two devices saving at the same time cannot lose each other's work.
- If the server cannot be reached, the site keeps working on the browser copy, shows a notice, and retries
  (every 30 seconds, when the connection returns, and when the tab is hidden).
- If this browser held progress for a different account, it is dropped instead of merged into the new one.
  On sign-out the browser copy is cleared after pending changes are sent.

## The API

The routes, what they accept and their errors are in [api.md](./api.md). In short: `GET/PATCH/DELETE
/api/progress` for the mirrored progress (PATCH cannot mark a solve or a passed task), the check routes for
submissions, `GET /api/submissions` and `GET /api/profile`.

## Setup

1. Create a Neon project and copy the **pooled** connection string.
2. Put it in `.env.local` as `DATABASE_URL=` (the line is already there, empty), and in the host's
   environment variables for production. It is a secret: never prefix it with `NEXT_PUBLIC_`.
3. Create the tables: `npm run db:migrate` (applies `drizzle/`; `0002` adds `submissions` and
   `user_badges`, and must be applied before deploying the server-side checks; `0003` adds `site_settings`
   and `admin_audit` for the dashboard; `0004` adds `theory_questions` and `catch_questions`, then run
   `npm run db:seed-questions` once to fill them). `npm run db:push` is a shortcut for a
   throwaway database.
4. After changing `db/schema.ts`, run `npm run db:generate` and commit the new file in `drizzle/`.
   `npm run db:studio` opens a browser view of the data.

## Not built yet

- Progress saved in the browser before server checks existed, and never synced, keeps its solved ticks on
  that device but is not counted by the server until the problem is submitted again.

## Rules

- Secrets live in environment variables and are listed, without values, in `.env.example`.
- No change to `store/` or `lib/progress-sync.ts` lands without tests for the merge and the sync store.
