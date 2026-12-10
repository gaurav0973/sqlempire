# SQL Empire: product spec

Status: current as of December 2026. This replaces the original "gamified empire" brief; see
[Change of plans](#change-of-plans-december-2026) at the end. Architecture and build status live in
[`PLAN.md`](./PLAN.md); the problem list is [`question.md`](./question.md).

## Product goal

Someone working through LeetCode's Top SQL 50 can open any of the 50 problems, write a query, and **watch
it run**: the data moves through each clause in SQL's logical order, step by step, on a canvas that
draws the input tables, a table for every clause, and the output. The visualizer is the product. Everything else (the problem text, checking, progress) exists to put a learner in front of it
with a real problem.

The site is deployed at sqlempire.mauryai.ai. The name is kept for now; the empire theme is not.

## Scope

- No accounts, no backend, no payments. A fully static site.
- SQL runs only in the browser: SQLite compiled to WASM (sql.js) inside a Web Worker.
- Progress (solved, attempts, hints used, last query per problem) is stored in localStorage behind a
  `ProgressStore` interface, so a real backend can replace it later without touching UI code.

## Content

- Exactly the 50 problems in `docs/question.md`, in the same order and the same seven sections:
  Select; Basic joins; Basic aggregate functions; Sorting and grouping; Advanced select and joins;
  Subqueries; Advanced string functions, regex and clauses.
- **Kept identical to LeetCode:** the problem, its title, difficulty, the table and column names, the output
  columns, and the ordering rule. An answer written here should be accepted on LeetCode.
- **Written for this site:** the statement (in our own words, not copied), the sample rows (our own, chosen
  to include the edge cases each problem is about), the hints and the concept glossary.
- Every problem shows its LeetCode number and links to the original. The site states that it is not
  affiliated with LeetCode.
- Problems are data: one JSON file per problem (`content/problems/NN-slug.json`), validated with Zod at build
  time. A problem has: id, slug, title, LeetCode id, section, difficulty, task, return columns, order note,
  tables (schema and rows), starter query, three hints, one or more reference solutions, whether order
  matters, whether column names are checked, and the names of the concepts it uses.
- Concepts live in one glossary (`content/concepts.json`). Each SQL idea is explained once, in one or two
  sentences with a short example, and every problem that uses it shows that same entry. No information is
  repeated: the statement says what to return, the Order row says how to sort, the hints give the steps for
  this problem, and the glossary explains the SQL.
- A problem that asks for a statement other than SELECT (only #46, Delete Duplicate Emails) is a
  `mutation`: the learner's DELETE runs on a fresh copy of the tables and a check query compares what is left.
- Every reference solution runs on every build. When a problem has several, each must agree with the others
  and return the declared columns, or the build fails.

### SQLite versus MySQL

LeetCode accepts MySQL; the site runs SQLite. Differences are closed where it is cheap and explained where
it is not:

- Added as custom functions: `DATEDIFF`, `DATE_FORMAT`, `YEAR`, `MONTH`, `DAY`, `CHAR_LENGTH`.
- Already in SQLite 3.54: `IF`/`IIF`, `CONCAT`, `REGEXP` (supplied by us), window functions.
- Integer division truncates in SQLite. Hints mention it on the problems where it matters.
- Each problem page carries a short "this runs on SQLite" note.

## The visualizer (core feature)

On Run, the query is split into SQL's logical stages and each stage is shown as a table:

FROM / JOIN → WHERE → GROUP BY → HAVING → SELECT (including window functions) → DISTINCT → ORDER BY → LIMIT

plus, where the query uses them, subqueries and CTEs (shown as their own stages), UNION / UNION ALL /
INTERSECT / EXCEPT (each part step by step, then the parts stacked and colour-coded, then the dedupe), and
DELETE (the rows removed, then what remains).

- Each intermediate result comes from a derived query run against SQLite, so what is shown is what SQLite
  computes, not a reimplementation.
- Animation: rows failing WHERE fade and strike through; JOINs draw lines between matched rows and show
  LEFT JOIN's unmatched rows with NULLs; GROUP BY collapses rows into coloured buckets; aggregates count up;
  ORDER BY re-sorts; LIMIT cuts the rest.
- One plain-English sentence per step ("WHERE kept 5 of 10 rows: only rows where … is true").
- Controls: play, pause, step back and forward, scrub, jump to the result, speed.
- The SQL clause for the current step is highlighted in the editor.
- A query the stepper cannot handle still runs; the result is shown with a note that steps are unavailable.
- `prefers-reduced-motion` switches to steps without animation. Visualized rows are capped (200) with a
  "showing first N" note.

### The canvas

The middle panel of the workspace. It is built from the same stages as above, turned into a chain of tables
(`visualizer/flow.ts`):

- **Layout:** the input tables on the left, then one table per clause from left to right (FROM, JOIN, WHERE,
  GROUP BY, HAVING, SELECT, DISTINCT, ORDER BY, LIMIT), ending on the output. The parts of a UNION run as
  stacked lanes that meet at the stacked result. A CTE or an inner query is drawn as a side table, and the
  next clause keeps reading the main table.
- **Links:** every output row is linked to the row or rows it came from, drawn as dashed curves. A JOIN's
  columns are coloured by the table they came from, unmatched rows are marked "no match", and a GROUP BY
  shows each bucket as a coloured band.
- **Verdicts:** a row removed by WHERE, HAVING, DISTINCT or LIMIT is struck through in place with a pill
  (kept, removed, duplicate, cut). HAVING judges whole groups.
- **Live:** the picture redraws about 350 ms after typing stops. Half-typed SQL keeps the last good picture
  and shows a short note. Each new picture replays with a camera that follows the data, taking about
  12 seconds at most; panning or zooming yourself stops the camera, and Fit hands it back.
- **Zoom and pan:** scroll to zoom, drag to pan, double-click to fit. The canvas can go full screen.
- **Hover or focus** on a table shows its one-sentence explanation and highlights its clause in the editor.
- **Keyboard:** Alt+1, Alt+2 and Alt+3 jump to the problem, canvas and editor; on the canvas, arrows pan,
  `+` and `-` zoom, `0` fits, `[` and `]` step through the clauses, `R` replays, `F` toggles full screen and `?`
  lists the shortcuts.
- A DELETE problem draws the table, the rows removed, and the table after.
- `prefers-reduced-motion` turns the animations and camera glides off.

## Progress (minimal by design)

- A problem list with a checkmark per solved problem and a count per section.
- "N / 50 solved" in the header and a "Continue" button to the next unsolved problem.
- No XP, ranks, streaks, stars, map, unlocking or leaderboards. Every problem is open.

## UX

- **Problem page:** a three-panel workspace.
  - Left: the problem (statement, return columns, order rule), a Tables tab with every row and PK/FK
    markers, a Hints tab (revealed one at a time), and a Concepts tab with a short glossary entry for each
    idea the problem uses, linking to the Learn lesson where there is one.
  - Text in the left panel reads like an editor: SQL, table and column names are highlighted code chips, and
    examples (and the answer hint) are read-only code blocks with line numbers.
  - Middle: the canvas.
  - Right: the editor, Run, Submit and Reset, and a drawer with the Result and Feedback tabs.
  - Panels can be resized (drag a divider or use the arrow keys, double-click to reset), and folded to a
    thin strip; their order is fixed. The layout is remembered in localStorage. Below the large breakpoint
    the panels stack.
- **Editor:** CodeMirror 6 with SQL highlighting. Completion offers the tables, the columns of the tables in
  scope (aware of aliases and joins, qualifying a column that exists in two tables), and common functions;
  it inserts plain names, never quoted ones. Tab accepts a suggestion. Ctrl/Cmd+Enter runs and replays;
  adding Shift submits.
- **Feedback** is specific, never just "wrong": wrong columns, wrong row count, extra or missing rows with a
  diff, wrong order (on ordered problems). SQLite errors are translated into plain English with a suggested
  fix.
- **Learn:** short lessons (SELECT, WHERE, JOIN so far), each on a tiny sample database. The left panel
  has a Learn tab (a few short sections with examples) and a Try it tab (small tasks, checked automatically).
  The canvas and editor work as on a problem page. A finished lesson points to practice problems and the next
  lesson. Lesson progress is stored apart from problem progress.
- **Landing page:** about the product, built from ChaiUI registry blocks (`ui/chai/blocks/`), and each fact
  appears once:
  - hero: an animated badge, "Watch your SQL run", one line on what the site is, and two buttons. The main one
    is "Start learning" for a first visit; a returning visitor gets "Continue" to their next lesson, or to their
    next unsolved problem once they have solved some. The second goes to the problems;
  - the one central element: a real run of problem 8, framed like the workspace (query beside the canvas),
    precomputed so no SQL engine loads;
  - a stat strip (problems, sections, lessons, sign-ups);
  - how it works: write a query, watch it run, check your answer;
  - what's inside: a seven-cell feature bento;
  - the seven practice sections, each linking to its first problem;
  - questions (LeetCode compatibility, affiliation, where progress lives, what to know first);
  - a closing call-to-action panel and the footer.
  Sections fade in once as they scroll into view, and stay still with reduced motion.
- Responsive (panels stack on narrow screens), keyboard accessible (see the canvas shortcuts above),
  WCAG AA contrast, visible focus.

### Visual identity: ChaiUI

The chaicode.com look, through the ChaiUI design system (components under `ui/chai/`):

- dark by default on neutral near-black, with a light theme;
- white Manrope type, Montserrat for titles, Onest for the wordmark;
- one cream highlight phrase per paragraph;
- hairline cards with no shadows;
- one solid button per screen (asymmetric corners), outline buttons beside it;
- orange is never a fill;
- copy is in sentence case, with no em dashes and no all-caps eyebrows.

## Technical requirements

- Next.js (App Router, static export), TypeScript strict, Tailwind v4, framer-motion, Zustand, sql.js in a
  Web Worker via Comlink, Zod.
- **Safety:**
  - learner SQL runs only in the worker;
  - a statement guard allows SELECT/WITH only (DELETE on mutation problems);
  - the database is read-only (`PRAGMA query_only`);
  - row caps apply to output, validation and visualization;
  - a main-thread watchdog terminates and restarts the worker on timeout.
- **Reliability:**
  - error boundaries;
  - recovery from a worker crash;
  - a localStorage failure falls back to memory;
  - stored progress is versioned with migrations (v3 today; earlier empire-era progress is dropped, keeping only settings).
- **Performance:**
  - the WASM and the visualizer are loaded lazily;
  - the WASM file is versioned so it can be cached forever;
  - the landing demo is computed at build time, so the landing page loads no SQL engine.
- **SEO:** per-problem pages with titles and descriptions.
- **Analytics:** optional Plausible, off unless an env var is set; no cookies, no personal data.
- **Quality gate (`npm run check`):** content validation (all reference solutions), typecheck, ESLint,
  Prettier, Vitest.

## Definition of done

A visitor can open the site, pick any of the 50 problems, write a query, watch every step of it run, submit it,
see specific feedback, and have it marked solved, without signing up, on desktop and on mobile. The build
fails if any problem file is invalid or any reference solution disagrees. The site deploys with one command.

## Change of plans (December 2026)

The original brief asked for 50 original, empire-themed levels (soldiers, cities, a territory map, XP and
ranks from Soldier to Emperor) with a maroon, gold and parchment look. That was replaced:

| Before | Now |
| --- | --- |
| 50 original levels plus a Level 0 tutorial | The 50 LeetCode Top SQL 50 problems, same tables and outputs |
| Empire story per level | Plain problem statement in our own words |
| Territory map, unlocks, XP, ranks, streak, stars | Solved checkmarks and per-section counts |
| Maroon, gold and parchment | ChaiUI (chaicode.com look) |
| Gamification wraps the visualizer | The visualizer is the product |

### The canvas workspace

After the pivot, the step-by-step player (one stage at a time under a stepper) was replaced by the
three-panel canvas workspace: problem, canvas and editor, with the data flowing left to right through a table
per clause. The older player remains in the code (`visualizer/components/`, `ui/problem/problem-workspace.tsx`)
and is used for any problem not listed in `lib/canvas.ts`; today all 50 are listed.
