# Roadmap

## Done

1. **Scaffold:** Next.js, Tailwind, lint, format and test tooling (first a static export, later the server runtime).
2. **Engine:** worker, guard, watchdog, row caps, validator with diffs, friendly errors.
3. **Visualizer:** every clause in [visualizer.md](./visualizer.md), with editor highlighting and a fallback.
4. **Content:** the 50 problems as JSON, every reference solution agreeing.
5. **Visualizer additions:** set operations and DELETE.
6. **ChaiUI redesign:** problem list and workspace, both themes, minimal progress.
7. **CI** on every push and pull request.
8. **Canvas workspace:** rolled out one section at a time, each reviewed, until all 50 problems used it.
9. **Learn:** the first three lessons (SELECT, WHERE, JOIN) with auto-checked tasks.
10. **Content audit:** one concept glossary, no repeated information, editor-styled text.
11. **Homepage redesign** as a product page.
12. **Fixed panel order.**
13. **Code cleanup:** the old step player and its workspace removed; problems and lessons share one
    workspace shell, editor pane and nav; one content loader routine; unused components, icons and packages
    removed; the docs split into one file per feature.

14. **Learn track completed:** every lesson, from SELECT to DELETE ([learn.md](./learn.md)).
15. **Catches page** (first called Interview): route `/interview`, shown last in the nav after Theory ([interview.md](./interview.md)).
16. **Theory page:** `/theory`, the fourth tab ([theory.md](./theory.md)).
17. **Architecture review, first round:** one Progress module for problems and lessons ([progress.md](./progress.md)),
    one check flow through play sinks ([workspace.md](./workspace.md)), the "where next" rule as a tested
    function, the loader kept off the client by a lint rule, and the plans for a database, Clerk and Dodo
    Payments ([database.md](./database.md), [auth.md](./auth.md), [payments.md](./payments.md)).
18. **Sign-in and the server runtime:** Clerk, the gate in `proxy.ts` (everything except the home page needs
    sign-in), and the move from a static export to a Next.js server build ([auth.md](./auth.md),
    [deployment.md](./deployment.md)).
19. **Progress in the account:** Neon through Drizzle, merged on sign-in and synced as small changes, with
    the browser copy still driving the screens ([database.md](./database.md)).
20. **Profile page:** a daily streak and a year of activity ([profile.md](./profile.md)).
21. **Logo:** the mark in the header, the tab, app icons, the social preview and the sign-in card; a
    one-line footer.
22. **Content API:** theory, interview and concepts served at `/api/content/[kind]`, still from files.
    Theory and catches later moved to the database.
23. **Server-checked answers,** with every submission and badge saved, and an admin dashboard
    ([api.md](./api.md), [dashboard.md](./dashboard.md)).
24. **Architecture review, second round:** route wrappers for auth and errors, one module per question kind,
    one view per problem and lesson for pages and API, one browser fetch hook, and dead code removed.

## Next

- **Architecture, still to do:** a second adapter behind the engine worker so the watchdog and reseed logic
  can be tested; one set of response types shared by the dashboard's routes and tabs; payments.
- **Review fixes not done:** the canvas fitting its content on first load, links from a solved problem to its
  lesson and interview question, and larger tap targets and text on phones.
- **Review pass:** light theme and phone width across all 50 problems.
- **E2E tests:** Playwright for open problem, write query, submit, marked solved. Playwright is configured
  (`npm run test:e2e`) but has no specs yet.
- **Sync follow-ups:** show the "could not sync" notice outside the profile page, and a test of two browsers
  syncing one account.
- **Content-Security-Policy.** The other security headers are set in `next.config.ts`. A policy needs an
  allow-list for Clerk and the SQL engine and should be tried in report-only mode first.
- **SEO:** `robots.txt` and `sitemap.xml` exist (`app/robots.ts`, `app/sitemap.ts`). Lessons and problems are
  behind sign-in, so only the home page can be indexed unless that changes. The social preview image exists.
- **`www` domain:** `www.sqlempire.mauryai.in` does not resolve; add a DNS record and the domain in Vercel if wanted.
- **Google or GitHub sign-in on production:** needs your own OAuth credentials in Clerk
  ([deployment.md](./deployment.md#going-live-once)); only email sign-in is on today.
- **Lighthouse pass,** 90+ on all four.
- **Name:** decide whether to keep "SQL Empire".

## Known limitations

Visualizer limits are in [visualizer.md](./visualizer.md#limitations). Beyond those:

- Integer division differs from MySQL ([engine.md](./engine.md#sqlite-versus-mysql)).
- A recursive CTE is drawn as one card, without its steps ([visualizer.md](./visualizer.md#limitations)).
- Only the sample rows on the site are checked, so a query can pass here and fail one of LeetCode's hidden
  tests.
- Only a few problems have been looked at on screen in every section; the rest are covered by tests that
  draw every starter query and solution.
