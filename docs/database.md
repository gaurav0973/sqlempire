# Database

A learner's progress is saved to their account, in Postgres on Neon, through Drizzle. The browser copy stays
the one the screens read, so the site works the same offline and never waits on the network.

## What goes where

| Data | Where | Why |
| --- | --- | --- |
| Problems, lessons, theory, interview and concepts | Files in `content/`, built into the site; theory, interview and concepts also served by `GET /api/content/[kind]` | Easy to edit, reviewed in git, checked at build time. Content is deliberately **not** in the database |
| Running a query, the canvas, checking an answer | The browser (sql.js) | No server round trip; the flow is unchanged |
| Solved, attempts, hints used, last query, lesson tasks passed | **Database**, mirrored in the browser | Follows the learner across devices |
| What they did each day (submissions, solves, lesson tasks) | **Database**, mirrored in the browser | Streaks and the profile graph |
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

All three progress tables reference `users` with `ON DELETE CASCADE`, so deleting a user removes their progress.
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

## The API (`app/api/progress/route.ts`)

Signed-in only; the proxy answers a signed-out call with 401 and the handler checks again.

- `GET` returns `{ problems, lessons }` for the caller.
- `PATCH` takes a delta and saves it. Rejected with 400 if a slug or task number is not in the content, a
  value is out of range, or the body is malformed; 413 over 600 KB.
- `DELETE` forgets the caller's progress.
- The user id always comes from the session, never from the request body. 503 `database_not_configured`
  means `DATABASE_URL` is missing; the site keeps working on the browser copy.

## Setup

1. Create a Neon project and copy the **pooled** connection string.
2. Put it in `.env.local` as `DATABASE_URL=` (the line is already there, empty), and in the host's
   environment variables for production. It is a secret: never prefix it with `NEXT_PUBLIC_`.
3. Create the tables: `npm run db:migrate` (applies `drizzle/`). `npm run db:push` is a shortcut for a
   throwaway database.
4. After changing `db/schema.ts`, run `npm run db:generate` and commit the new file in `drizzle/`.
   `npm run db:studio` opens a browser view of the data.

## Not built yet

- Per-attempt history (every submission with its query and result). `daily_activity` is only the daily total.
- Moving the answer check to the server, which would also hide the solutions.
- Deleting a user's rows when they delete their Clerk account (a Clerk webhook; `ON DELETE CASCADE` does the rest).
- Showing the "could not sync" notice in the interface (the store sets `degradedReason`; nothing displays it).

## Rules

- Secrets live in environment variables and are listed, without values, in `.env.example`.
- No change to `store/` or `lib/progress-sync.ts` lands without tests for the merge and the sync store.
