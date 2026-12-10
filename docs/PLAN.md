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

The canvas adds a fourth step. `visualizer/flow.ts` (`buildFlow`) turns the stages into a chain of cards: the
input tables plus one card per clause. Every output row carries `from` references to the source rows it came
from, which is what the canvas draws as links. `resolveFlow` then works out, for a given number of visible
clauses, which rows are struck through and which verdict pills show, so a replay can reveal the query one
clause at a time. The workspace calls `preview()` shortly after typing stops and keeps the last good picture
while the SQL is half-typed.

Progress lives behind an async `ProgressStore` (localStorage, falling back to memory), versioned with
migrations.

## Modules

| Path | Responsibility |
| --- | --- |
| `content/` | `problems/*.json`, `learn/*.json` (lessons), `concepts.json` (the glossary), Zod schema (`schema.ts`), loader with cross-file checks, `generated/demo.json` |
| `engine/` | sql.js bootstrap and MySQL-compat functions (`database.ts`), guard, session (run, check, visualize, mutation), validator, friendly errors, worker and client |
| `visualizer/` | lexer and clause parser (`clauses.ts`), stage computation (`compute.ts`), the canvas flow model (`flow.ts`), the older stage views, grid and player |
| `store/` | `ProgressStore`, localStorage/memory implementations, migrations, rules (solved count, next unsolved), Zustand stores, `use-layout.ts` (panel order, widths and folds, persisted under `sqlempire:layout`) |
| `ui/` | problem panel (with the Concepts tab), tables panel, problem list, editor and its completion source (`sql-completion.ts`), `code-text.tsx` (editor-styled text: inline code chips and read-only code blocks), header |
| `ui/learn/` | lesson list, lesson workspace and lesson panel |
| `ui/chai/blocks/` | ChaiUI registry blocks adapted to Next links: animated badge, section head, stat strip, feature bento, CTA panel, footer (landing page) |
| `ui/canvas/` | `flow-workspace.tsx` (the page: live preview, panels, shortcuts), `panel-layout.tsx` (resize, fold), `flow-canvas.tsx` (camera, links, animation, full screen, keyboard) |
| `lib/` | `canvas.ts` lists the problems that open in the canvas workspace (all 50), `site.ts`, `utils.ts` |
| `app/` | `/` landing, `/learn` and `/learn/[slug]` lessons, `/problems` list, `/problems/[slug]` workspace, error and not-found pages |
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
- **Plain DOM for the canvas.** A world `div` carrying `translate` and `scale`, absolutely placed rows and an SVG
  layer for the links, with Web Animations for the flights. It is simple, accessible and easy to restyle,
  which matters more here than the scale a canvas library would give.
- **The camera follows the query.** A replay glides to each clause's table at a readable zoom, and ends on the
  output. Any manual pan or zoom hands control back; Fit takes it again. Step time shrinks for long chains so
  a replay stays near 12 seconds.
- **Side computations stay on the side.** A CTE or inner query is drawn as its own card but does not become
  "the table the next clause reads", so the main chain keeps its row links. UNION parts are drawn as lanes.
- **The editor inserts plain names.** The SQLite dialect quotes mixed-case names with backticks, which the
  highlighter coloured like strings. The completion source (`ui/sql-completion.ts`) supplies unquoted names,
  alias-aware columns and functions instead of the dialect's schema completion.
- **Each idea is explained once.** Problems name the concepts they use; the Concepts tab shows those entries
  from one glossary (`content/concepts.json`), one or two sentences and an example each. Earlier, every problem
  carried its own 3 or 4 long lessons plus a concept note, which re-taught LEFT JOIN, NULL, GROUP BY and COUNT
  many times over (about 54,000 characters in all). Statements leave sorting to the Order row, hints give the
  steps for one problem, and the glossary explains the SQL, so no piece of information appears twice.
- **Text looks like the editor.** Backticked code in any left-panel text renders as a chip coloured by the same
  lexer and palette as the editor; examples render as read-only editor blocks with line numbers.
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
8. **Canvas workspace (December 2026):**
   - prototype on problem 8, then rolled out one section at a time, each reviewed before the next: Select,
     Basic joins, Basic aggregate functions, Sorting and grouping, Advanced select and joins, Subqueries,
     and the string functions section. All 50 problems now open in it;
   - three resizable, foldable panels with a persisted layout (the order is fixed: problem, canvas, editor);
   - the canvas: links, verdict pills, count-up, zoom and pan, full screen, follow camera, keyboard shortcuts;
   - a Concepts tab for every problem (now drawn from the glossary, see 10);
   - editor completion fix (plain names, alias-aware columns, Tab to accept);
   - flow-model support for HAVING at group level, UNION lanes, side cards for CTEs and inner queries,
     SELECT without FROM, and DELETE.

9. **Learn:** SELECT, WHERE and JOIN lessons on a live canvas with auto-checked tasks, a lesson list with its
   own progress, and a reworked homepage with Learn and Practice side by side.
10. **Content audit:**
    - one concept glossary replaces the per-problem `concept` note and `lessons`;
    - statements no longer repeat the order rule, hints and lessons were tightened, lesson pages drop the
      summary that repeated their first section;
    - editor-styled text (code chips, code blocks) across the problem and lesson panels.
11. **Homepage redesign:** a product page built from ChaiUI registry blocks (animated badge, stat strip,
    feature bento, CTA panel, footer): hero, the demo framed like the workspace, how it works, what's inside,
    the seven sections, questions. Checked with the ChaiUI review in both themes and at phone width.
12. **Fixed panel order:** the move-left and move-right buttons are gone; panels are always problem, canvas,
    editor (layout store v2 drops any saved order, keeping widths and folds).

To do:

- **Review pass on the canvas:** check the light theme and phone width across all 50 problems (neither has been
  looked at since the canvas was built).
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

- **Window functions** show their results (a running total, a rank) but not the set of rows each value was
  computed from.
- **An inner query in FROM** (for example Biggest Single Number) shows only its result, not the GROUP BY and
  HAVING inside it, and has no row links back to its source table.
- **A CTE card** has no row-by-row links back to the table it reads.
- **A correlated subquery** (for example Product Price at a Given Date) is described in words, since it has
  no single result to draw.
- **Wide chains** (a UNION of several parts, or Students and Examinations) are small when fitted to the panel;
  full screen and the follow camera are the way to read them.
- Only a few problems have been looked at on screen in every section; the rest are covered by tests that draw
  every starter query and reference solution.

- SQLite integer division truncates where MySQL would give a decimal; a learner's query can be right for MySQL
  and wrong here on a few problems.
- The visualizer caps each stage at 200 rows. The stepper does not cover every possible query shape; anything
  it can't handle falls back to showing the result.
- Only the sample rows on the site are checked. A query can pass here and still fail one of LeetCode's hidden
  test cases.
- Progress is per browser; clearing site data clears it.
