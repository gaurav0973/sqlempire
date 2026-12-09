# SQL Empire: architecture and status

Spec: [`SPEC.md`](./SPEC.md). Setup and scripts: [`../README.md`](../README.md).

## Architecture in one paragraph

A statically exported Next.js (App Router) site. Each of the 50 problem pages is pre-rendered at build
time from a Zod-validated JSON file in `content/problems/`. In the browser, a Web Worker (Comlink) hosts
sql.js (SQLite/WASM), with MySQL-compatible date and string functions registered on top. All learner SQL runs
there, behind:

- a statement guard (SELECT/WITH, plus DELETE on the one mutation problem);
- a read-only database;
- row caps;
- a main-thread watchdog that terminates and restarts the worker on timeout.

The visualizer works in three passes:

1. A small parser slices the learner's SQL into clauses, keeping exact source ranges for highlighting in the
   editor. Compound queries (UNION and friends) are split into parts first.
2. For each logical stage, it builds a *derived query* that SQLite runs, so every intermediate table is
   computed by SQLite itself.
3. Rows are matched between stages by value, to drive the animation.

Progress lives behind an async `ProgressStore` (localStorage, falling back to memory), versioned with
migrations.

## Modules

| Path | Responsibility |
| --- | --- |
| `content/` | `problems/*.json`, Zod schema (`schema.ts`), loader with cross-file checks, `generated/demo.json` |
| `engine/` | sql.js bootstrap and MySQL-compat functions (`database.ts`), guard, session (run, check, visualize, mutation), validator, friendly errors, worker and client |
| `visualizer/` | lexer and clause parser (`clauses.ts`), stage computation (`compute.ts`), stage views, grid, player |
| `store/` | `ProgressStore`, localStorage/memory implementations, migrations, rules (solved count, next unsolved), Zustand stores |
| `ui/` | problem workspace, problem panel, tables panel, problem list, editor, header; `ui/chai/` holds ChaiUI registry components |
| `app/` | `/` landing, `/problems` list, `/problems/[slug]` workspace, error and not-found pages |
| `scripts/` | `validate-content.ts` (runs every reference solution), `build-demo.ts` (landing demo), `copy-wasm.mjs` |

## Key decisions

- **Exact problem shape, own words and data.** Table and column names, outputs and ordering match LeetCode
  so answers transfer. Statements are rewritten and sample rows are original, to avoid copying LeetCode's text.
- **Several reference solutions per problem.** Each is checked against the others on every build. This
  catches content mistakes that a single solution checked against itself never would. Tricky expected outputs
  were also checked by hand.
- **SQLite, not MySQL.** It is the only engine that runs well in the browser. The common MySQL functions LeetCode
  answers use are added as custom functions. The remaining gap (integer division) is called out in hints.
- **Derived queries over a reimplementation.** Each stage is real SQLite output, so the visualizer cannot
  disagree with the final result.
- **Mutation problems run on a scratch copy.** The learner's DELETE never changes the problem's tables; a
  check query reads what is left.
- **Minimal progress.** Solved state only. No XP or ranks, so nothing competes with the visualizer for attention.
- **The landing demo is precomputed** (`scripts/build-demo.ts`) so the landing page ships no WASM.

## Milestones

Done:

1. **Scaffold:** static export, Tailwind, lint/format/test tooling.
2. **Engine:** worker and client, guard, watchdog, row caps, validator with diff feedback, friendly errors, tests.
3. **Visualizer:**
   - SELECT, WHERE, JOIN (inner, left, cross, self), GROUP BY, HAVING, aggregates, DISTINCT, ORDER BY,
     LIMIT, subqueries and CTEs, window functions;
   - the player and editor highlighting;
   - fallback for queries it can't step through.
4. **Change of plans: content.** The 50 Top SQL 50 problems as JSON. All reference solutions agree and can
   be stepped through (`npm run content:validate -- --viz`).
5. **Visualizer additions:** UNION / UNION ALL / INTERSECT / EXCEPT, and DELETE.
6. **ChaiUI redesign:**
   - landing page, problem list and problem workspace;
   - dark and light themes;
   - minimal progress (store v3 with migration).
7. **CI:** GitHub Actions (`.github/workflows/ci.yml`) runs type generation, `npm run check`, the build and
   a production dependency audit on every push to `main` and every pull request.

To do:

- **Mobile pass:** check the stacked problem page at phone width (not yet checked in a browser).
- **E2E tests:** Playwright for open problem → write query → visualize → submit → marked solved. Playwright
  is configured, but there are no specs yet.
- **Security headers:**
  - `vercel.json` and `public/_headers` with a strict CSP (allowing `wasm-unsafe-eval`);
  - fill in `scripts/postbuild-csp.ts`, currently an empty stub.
- **SEO:** sitemap, robots.txt and OpenGraph images.
- **Lighthouse pass** (target 90+ on all four).
- **Name:** decide whether to keep "SQL Empire" now that the theme is gone.

## Known limitations

- SQLite integer division truncates where MySQL would give a decimal; a learner's query can be right for MySQL
  and wrong here on a few problems.
- The visualizer caps each stage at 200 rows. The stepper does not cover every possible query shape; anything
  it can't handle falls back to showing the result.
- Only the sample rows on the site are checked. A query can pass here and still fail one of LeetCode's hidden
  test cases.
- Progress is per browser; clearing site data clears it.
