# The admin dashboard

One page, `/dashboard`, for the people who run the site. It needs no other tool to see how the site is doing, look after learners, and change the few things that can change without a deploy.

## Who can see it

An admin is a Clerk user whose public metadata is `{ "role": "admin" }`. That is the only rule (`lib/admin-role.ts`).

- The header shows a **Dashboard** link to admins only. Hiding the link is a courtesy.
- The page (`app/dashboard/page.tsx`) asks Clerk again on the server and shows the ordinary 404 page to everyone else, so it does not announce itself.
- Every `/api/admin/*` route calls `requireAdmin()` (`lib/admin-server.ts`), which asks Clerk for the user on each request. A signed-out call is 401, a signed-in non-admin gets 404, and removing the role takes effect at once.

To make the first admin, set the metadata in the Clerk dashboard (Users, the person, Public metadata). After that an admin can make or remove admins from the People tab. An admin cannot remove their own access or delete their own data, so the site is never left without one.

## What it shows and does

| Tab         | What it is for                                                                                                                                                                 |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Overview    | Accounts, learners, who was active today, this week and this month, submissions and the correct rate, a 30-day chart, the most tried and hardest problems, and the verdicts.  |
| People      | Everyone who has saved something, with search by name, email or id. Open one to see their problems, badges, activity and latest queries, and to act on them (see below).     |
| Submissions | Everyone's submissions, newest first, filtered by correct or wrong and by slug, each with its query. A single submission can be deleted.                                      |
| Content     | How each problem, lesson task and badge is doing next to the counts in `content/`. Which problems are hardest, which are skipped, which lessons lose people.                |
| Site        | An announcement banner shown at the top of every page. Visitors can close it. No deploy is needed to change it.                                                              |
| System      | Database size, tables and row counts, migrations applied, whether the database and Clerk are configured (yes or no, never a value), uptime and memory.                       |
| Log         | What the admins did, who did it and to whom.                                                                                                                                  |

Actions on a person: give or take away a badge, make or remove an admin, reset progress (progress, activity, submissions and badges, but they stay a user) and delete their data. The last three ask for confirmation in words first. Deleting data keeps their sign-in account; remove the account itself in the Clerk dashboard. Every action is written to the log.

## What it does not do

Problems, lessons, theory and Catches stay as files in the repo, checked on every build (see `docs/content.md`). The dashboard shows how they are doing; to change one, change the file. That keeps content reviewable in git and out of the database.

## Where things are

- `app/dashboard/page.tsx`: the gated page. `ui/admin/`: one file per tab.
- `app/api/admin/*`: the routes (`overview`, `users`, `users/[id]`, `submissions`, `content`, `system`, `settings`, `audit`).
- `db/admin.ts`: every query the dashboard runs.
- `lib/admin-role.ts`, `lib/admin-server.ts`: the role rule and the server helpers around Clerk.
- Two tables (migration `0003`): `site_settings` (key and value, now only `announcement`) and `admin_audit` (admin, action, target, detail, time). `/api/announcement` is public so signed-out visitors see the banner too.
