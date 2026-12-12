# The admin dashboard

One page, `/dashboard`, for the people who run the site. It needs no other tool to see how the site is doing, look after learners, and change the few things that can change without a deploy.

## Who can see it

An admin is a Clerk user whose public metadata is `{ "role": "admin" }`. That is the only rule (`lib/admin-role.ts`).

- The header shows a **Dashboard** link to admins only. Hiding the link is a courtesy.
- The page (`app/dashboard/page.tsx`) asks Clerk again on the server and shows the ordinary 404 page to everyone else, so it does not announce itself.
- Every `/api/admin/*` route calls `requireAdmin()` (`lib/admin-server.ts`), which asks Clerk for the user on each request. A signed-out call is 401, a signed-in non-admin gets 404, and removing the role takes effect within 30 seconds. It also refuses a request the browser says came from another site (`Sec-Fetch-Site`), so a page elsewhere cannot make an admin act here.

The user routes accept only real Clerk ids (`user_` and letters or digits) and a badge can only be given to an account that exists.

To make the first admin, set the metadata in the Clerk dashboard (Users, the person, Public metadata). After that an admin can make or remove admins from the People tab. An admin cannot remove their own access or delete their own data, so the site is never left without one.

## Moving around

- A **side menu** with an icon for each section (on a phone it is a row of chips that scrolls sideways). The page greets the admin by first name, then username, then the start of their email.
- **Number keys 1 to 8** jump between sections (not while typing in a field).
- The section is in the address (`/dashboard#questions`), so a refresh or a shared link keeps your place.
- Sections fade in and out, and numbers count up. Both switch off with reduced motion. Sections show grey placeholders while they load.

## What it shows and does

| Tab         | What it is for                                                                                                                                                                 |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Overview    | Accounts, learners, who was active today, this week and this month, submissions and the correct rate (with the change since last week), a chart of submissions per day (7, 14 or 30 days, with a tooltip on hover or the arrow keys), the most tried and hardest problems with their correct rate, and the verdicts. The stat cards are clickable and jump to the section behind them. Add a question and Refresh sit at the top. |
| People      | Everyone who has saved something, with search by name, email or id, sortable columns and a green dot for anyone seen in the last day. Open one to see their problems, badges, activity and latest queries, and to act on them (see below).     |
| Submissions | Everyone's submissions, newest first, filtered by correct or wrong and by slug, each with its query. A single submission can be deleted.                                      |
| Questions   | Add, change, move and delete the theory questions and the catches. They are in the database, so a change is live within moments, no deploy. Download gives the same file format as the repo.                                                  |
| Content     | How each problem, lesson task and badge is doing next to the counts in `content/`. Which problems are hardest, which are skipped, which lessons lose people.                |
| Site        | An announcement banner shown at the top of every page. Visitors can close it. No deploy is needed to change it. The banner is cached for five minutes and refreshed the moment you save.                                                              |
| System      | Database size, tables and row counts, migrations applied, whether the database and Clerk are configured (yes or no, never a value), uptime and memory.                       |
| Log         | What the admins did, who did it and to whom.                                                                                                                                  |

Actions on a person: give or take away a badge, make or remove an admin, reset progress (progress, activity, submissions and badges, but they stay a user) and delete their data. The last three ask for confirmation in words first. Deleting data keeps their sign-in account; remove the account itself in the Clerk dashboard. Every action is written to the log.

## Questions in the database

The theory questions and the catches are edited here, not in the repo (`theory_questions` and `catch_questions`, migration `0004`).

- **Reading.** The pages, `/api/content/theory`, `/api/content/interview` and each lesson's catches read them through `content/questions.ts`. Reads are cached and refreshed the moment the dashboard saves (tag `questions`), or after an hour. If there is no database (a build or a test without `DATABASE_URL`) or it cannot be reached, `content/theory.json` and `content/interview.json` stand in, so a page never goes blank. Rows in the database always win: if you delete every question, the page is empty.
- **Rules.** `content/question-rules.ts`: a question is 10 to 200 characters, an answer 10 to 400 (theory) or 360 (catches), backticks in pairs, no em dashes, no question twice (any capitals), and a catch's example starts with SELECT, WITH or DELETE. The save route refuses anything else and says why.
- **Order.** A theory question sits in its topic (the order of `THEORY_TOPICS`), a catch in its lesson (the order of the course), then by `position`. A new one goes to the end of its topic or lesson; the arrows swap it with its neighbour; moving it to another topic or lesson puts it at the end there.
- **Seeding.** `npm run db:seed-questions` loads the two files into empty tables and leaves a table that already has rows alone. `-- --force` empties the tables first, which throws away dashboard edits, so Download first. Run it once on every new database, after `npm run db:migrate`.
- **Backup.** Download (Questions tab) gives `theory.json` or `interview.json` in the repo's format, numbered 1 to n. Commit it to keep the repo's seed current.
- **Examples are not run.** The test that runs every catch example on its lesson's tables covers the seed file. A catch added on the dashboard is checked for shape, not run: try the query on the lesson's canvas first.

## What it does not do

Problems, lessons and the concept glossary stay as files in the repo, checked on every build (see `docs/content.md`): they carry solutions that are run, so they are reviewed in git. The Content tab shows how they are doing; to change one, change the file.

## Where things are

- `app/dashboard/page.tsx`: the gated page. `ui/admin/`: one file per tab, `admin-dashboard` (the menu, shortcuts and hash), `admin-nav` (the section list) and `use-count-up`.
- `app/api/admin/*`: the routes (`overview`, `users`, `users/[id]`, `submissions`, `content`, `system`, `settings`, `audit`).
- `db/admin.ts`: every query the dashboard runs.
- `lib/admin-role.ts`, `lib/admin-server.ts`: the role rule and the server helpers around Clerk.
- Tables: migration `0004` adds `theory_questions` and `catch_questions`. Migration `0003`: `site_settings` (key and value: `announcement`, and `visits`, the footer's visit count) and `admin_audit` (admin, action, target, detail, time). `/api/announcement` is public so signed-out visitors see the banner too.
