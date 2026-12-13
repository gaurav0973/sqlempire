# The API

Everything the browser reads or saves goes through `app/api`. Pages are still rendered on the server from the
same data layer (`content/views.ts`, `db/progress.ts`), so they never fetch their own API; a client that is
not this site (a mobile app, a script) gets exactly what the pages show.

Every route except the Clerk webhook needs a signed-in user: the proxy answers a signed-out call with 401
and each handler checks again. The user id always comes from the session, never from the request. A
handler is wrapped in `userRoute`, `publicRoute` (`lib/http.ts`) or `adminRoute` (`lib/admin-server.ts`):
the wrapper checks the caller and turns errors into answers, and the handler says `refuse(status, code)`.

## Content (from the files in `content/`; theory and catches from the database)

Cached privately for 5 minutes with an ETag, since content changes only with a deploy.

| Route | Answers |
| --- | --- |
| `GET /api/problems` | `{ sections, problems }`: the 50 problems as summaries |
| `GET /api/problems/[slug]` | `{ problem, concepts, prev, next }`: the problem **without its solutions or hints** |
| `GET /api/lessons` | `{ lessons }`: each lesson's summary and its number of tasks |
| `GET /api/lessons/[slug]` | `{ lesson, practice, interview, prev, next }`: the lesson **without its task solutions** |
| `GET /api/content/theory`, `/interview`, `/concepts` | The question files and the concept glossary |

## Checking answers (on the server)

The reference solutions never reach the browser (a test checks every problem and lesson). Running a query
and drawing the canvas stay in the browser; only the verdict comes from the server.

| Route | Does |
| --- | --- |
| `POST /api/problems/[slug]/check` | Body `{ sql, submit, day }`. Answers the check (`{ ok, run, ms, verdict }` or `{ ok: false, error }`), plus `firstSolve` on a submission |
| `POST /api/lessons/[slug]/tasks/[task]/check` | The same for one lesson task (`task` is 0-based) |
| `POST /api/problems/[slug]/hints` | Body `{ count }` (1 to 3). Answers the first `count` hints and saves that they were seen |

- `submit: false` is the quiet check after Run (the "looks right, submit it" nudge): nothing is saved.
- `submit: true` saves a row in `submissions`, counts the attempt, and on a pass marks the problem solved
  (or the lesson task passed) and adds to the day's counts. `day` is the learner's local date; an
  implausible one is replaced by today in UTC.
- The checker (`engine/server-check.ts`) runs sql.js in one worker thread, bundled with its WASM by
  `scripts/build-check-worker.mjs` into `engine/generated/check-worker.cjs` before `dev` and `build`.
  Checks run one at a time; one that takes over 5 seconds is stopped by terminating the worker, which the
  next check restarts. More than 20 waiting gets 503 `checker_busy`.
- The browser side is `store/checker.ts`. If the server cannot be reached, nothing is counted and the
  learner sees "Could not check your answer".

## The learner's data (the database)

| Route | Does |
| --- | --- |
| `GET /api/progress` | `{ problems, lessons, activity }` for the caller |
| `PATCH /api/progress` | Saves what the browser changed: last query, attempts, hints, daily counts. **Cannot** mark a solve or a passed task; those come only from the check routes |
| `DELETE /api/progress` | Forgets the caller's progress, submissions and badges |
| `GET /api/submissions?problem=slug` (or `?lesson=slug`), `&limit=` | The caller's latest submissions there, newest first (the problem page's Submissions tab) |
| `GET /api/profile?today=YYYY-MM-DD` | `{ today, stats, currentStreak, badges }` worked out from the database; saves newly earned badges with the date |
| `GET /api/submissions?recent=1`, `&limit=` | The caller's latest submissions across every problem and lesson (the profile's Submissions tab) |
| `GET /api/announcement` | `{ text }`: the site-wide message an admin switched on, or `null`. Public |
| `GET`/`POST /api/visit` | `{ visits }`: the total number of visits, shown in the footer. `POST` adds one (the page sends it once per browser session; robots and other sites are not counted, and one address counts once every ten minutes). Stored as one row in `site_settings`, with no cookie and nothing kept about the visitor. Public |

## Admin (the dashboard; see [dashboard.md](./dashboard.md))

Every route here needs an admin: 401 when signed out, 404 when signed in but not an admin.

| Route | Does |
| --- | --- |
| `GET /api/admin/overview` | Accounts, learners, activity, submissions, a 30-day series, most tried and hardest problems |
| `GET /api/admin/users?q=&page=` | People who saved something, with their Clerk name and email; `q` searches Clerk |
| `GET /api/admin/users/[id]` | One person: progress, activity, badges, latest submissions |
| `POST /api/admin/users/[id]` | `{ action }`: `reset`, `delete`, `makeAdmin`, `removeAdmin`, `grantBadge`, `revokeBadge` (with `badgeId`). Logged |
| `GET /api/admin/submissions` | Everyone's submissions; `pass=yes\|no`, `slug`, `user`, `before`, `limit` |
| `DELETE /api/admin/submissions?id=` | Delete one submission. Logged |
| `GET /api/admin/content` | Per problem, lesson task and badge numbers, next to the counts in `content/` |
| `GET /api/admin/system` | Table sizes, migrations, which settings are present (yes or no), runtime |
| `GET`/`PUT /api/admin/settings` | The announcement banner. Logged |
| `GET`/`POST`/`PUT`/`PATCH`/`DELETE /api/admin/questions/[kind]` | `kind` is `theory` or `catches`. List; add; change (`id` in the body); move up or down in its topic or lesson; delete (`?id=`). Checked by `content/question-rules.ts`, logged, and the pages refresh |
| `GET /api/admin/questions/export?kind=` | The questions as `theory.json` or `interview.json`, to keep a copy in the repo |
| `GET /api/admin/audit` | The latest 100 admin actions |

## Webhook

`POST /api/webhooks/clerk` is public and verified with `CLERK_WEBHOOK_SIGNING_SECRET` (400 when the signature
is wrong). On `user.deleted` it deletes the `users` row, and every table cascades from it. Set it up in the
Clerk dashboard (Webhooks, add an endpoint for this URL, event `user.deleted`).

## Errors

`401 unauthorized`, `400 invalid_json | invalid_body | unknown_content | invalid_activity`, `404 not_found`,
`413 too_large`, `503 database_not_configured | checker_busy`, `500 server_error`. Bodies are
`{ "error": "..." }`.
