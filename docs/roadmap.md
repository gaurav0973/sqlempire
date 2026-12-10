# Roadmap

## Done

1. **Scaffold:** static export, Tailwind, lint, format and test tooling.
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
15. **Interview page:** `/interview`, a third tab beside Learn and Practice ([interview.md](./interview.md)).
16. **Theory page:** `/theory`, the fourth tab ([theory.md](./theory.md)).
17. **Architecture review, first round:** one Progress module for problems and lessons ([progress.md](./progress.md)),
    one check flow through play sinks ([workspace.md](./workspace.md)), the "where next" rule as a tested
    function, the loader kept off the client by a lint rule, and the plans for a database, Clerk and Dodo
    Payments ([database.md](./database.md), [auth.md](./auth.md), [payments.md](./payments.md)).

## Next

- **Architecture, still to do:** a second adapter behind the engine worker so the watchdog and reseed logic
  can be tested; splitting a problem into a public part and a checker part so solutions can be served
  separately; one server runtime for the database, auth and payments.
- **Review fixes not done:** the canvas fitting its content on first load, links from a solved problem to its
  lesson and interview question, and larger tap targets and text on phones.
- **Review pass:** light theme and phone width across all 50 problems.
- **E2E tests:** Playwright for open problem, write query, submit, marked solved. Playwright is configured
  (`npm run test:e2e`) but has no specs yet.
- **Security headers** ([deployment.md](./deployment.md#not-set-up-yet)).
- **SEO:** sitemap, robots.txt and OpenGraph images. Problem and lesson pages already have titles and
  descriptions.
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
