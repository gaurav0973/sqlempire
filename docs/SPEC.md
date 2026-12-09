# SQL Empire — Product & Engineering Spec

> Source brief for the project. Implementation decisions live in `/DECISIONS.md`, known gaps in `/KNOWN_LIMITATIONS.md`, and the execution plan in `docs/PLAN.md`.

You are a senior full-stack engineer and product designer. Build "SQL Empire", a gamified, visual SQL learning platform, to be deployed at sqlempire.mauryai.ai. Make all reasonable decisions yourself, do not ask me questions, and state your assumptions in a short DECISIONS.md.

## PRODUCT GOAL
A learner with ZERO SQL knowledge should be able to start at Level 0 and, through ~50 progressive levels, learn SQL by SEEING what each query does. The core differentiator is a visual query simulator: when the learner runs a query, they watch the data move through each SQL clause step by step. This visualization is the main goal. Gamification wraps around it.

## V1 SCOPE (strict)
- NO authentication, NO accounts, NO backend database, NO payments.
- All progress (XP, completed levels, streak, last query per level) is stored in localStorage behind a storage abstraction (`ProgressStore` interface), so I can swap in a real backend and auth later without touching UI code.
- SQL runs 100% in the browser using SQLite compiled to WASM (sql.js) in a Web Worker, so user queries are sandboxed, cost nothing to host, and cannot touch a server.

## CONTENT
- Create 50 ORIGINAL levels, plus Level 0 (an interactive "What is a table?" tutorial). Do NOT copy LeetCode problem text, names or datasets. Follow the same concept progression as the LeetCode "SQL 50" study plan, with original scenarios and data (empire/kingdom theme works well: soldiers, cities, tax records, trade caravans, battles):
  1. Select (SELECT, WHERE, aliases, DISTINCT, LIKE, IS NULL)
  2. Basic Joins (INNER, LEFT, self join)
  3. Basic Aggregate Functions (COUNT, SUM, AVG, MIN, MAX)
  4. Sorting and Grouping (ORDER BY, GROUP BY, HAVING)
  5. Advanced Select and Joins (CASE, multi-table joins, conditional aggregation)
  6. Subqueries (scalar, IN/EXISTS, correlated)
  7. Advanced String Functions / Regex / Clauses (string functions, window functions basics, date functions)
- Levels live as DATA, not code: one JSON/YAML file per level validated with a Zod schema at build time. Each level has: id, title, territory, difficulty, story text, concept explanation (plain English, beginner-friendly), schema + seed data, task, starter query, 3 progressive hints, reference solution(s), whether row order matters, XP reward, and "concepts introduced".
- Validation of answers: execute the learner's query and the reference solution in the worker, compare result sets (column names and values; ignore row order unless the level says order matters; handle NULLs and numeric float tolerance). Give specific feedback: wrong columns, wrong row count, extra/missing rows with a diff view. Never just say "wrong".

## THE VISUAL SIMULATOR (core feature)
When the learner clicks "Run" or "Visualize", show a step-by-step animated pipeline in SQL's logical execution order:
FROM/JOIN -> WHERE -> GROUP BY -> HAVING -> SELECT (incl. DISTINCT, window functions) -> ORDER BY -> LIMIT
- Parse the query using a SQL parser (e.g. node-sql-parser, SQLite dialect) and compute the intermediate result after each stage by running derived queries against SQLite in the worker. Show each stage as a table.
- Animations: rows highlight, rows that fail a WHERE fade out and slide away, JOINs draw connecting lines between matched rows (and show unmatched rows for LEFT JOIN with NULLs), GROUP BY visibly collapses rows into buckets, aggregates tick up, ORDER BY animates rows re-sorting, LIMIT cuts off the rest.
- Controls: Play / Pause / Step forward / Step back / Speed slider / Scrub timeline / Skip to final result. Each step shows a one-line plain-English explanation ("WHERE kept 4 of 10 rows because salary > 5000").
- Highlight the SQL clause in the editor that corresponds to the current step.
- If the query is unsupported by the stepper (parser failure, unsupported syntax), degrade gracefully: still run it and show the result table, with a friendly note that step visualization is unavailable for this query.
- Respect prefers-reduced-motion (switch to step-by-step with no animation).
- Handle large tables well (virtualize rows, cap visualized rows with a "showing first N" indicator).

## GAMIFICATION (v1 level)
- A map of "territories" (the 7 sections) with levels as nodes; levels unlock sequentially, but allow a "jump ahead" option.
- XP, ranks (Soldier -> Commander -> General -> Emperor), a daily streak, stars per level (3 stars: solved; fewer hints used; solved efficiently), subtle celebration animations on success.
- No fake leaderboards or social features in v1.

## UX
- Layout: left panel (story, task, concept, hints, schema browser), center (SQL editor), right/bottom (visualizer and results tabs).
- Editor: CodeMirror 6 or Monaco, with SQL highlighting, autocompletion of the level's tables and columns, and Ctrl/Cmd+Enter to run.
- Schema viewer showing tables, columns, types, and sample rows, with PK/FK relationships.
- Beginner-friendly: friendly error messages that translate SQLite errors into plain English with a suggested fix (e.g. unknown column -> "Did you mean X?").
- Fully responsive (usable on mobile; the visualizer may stack vertically), dark and light mode, keyboard accessible, WCAG AA contrast, ARIA labels, and visible focus states.
- Distinct, polished visual identity (empire theme: deep maroon, gold, parchment accents) and NOT a generic template look. Use a proper type scale and spacing system.

## TECH STACK
- Next.js (App Router) + TypeScript (strict) + Tailwind CSS, Framer Motion for animation, Zustand for state, sql.js in a Web Worker (via Comlink), Zod for schemas.
- Statically exportable and deployable to Vercel or Cloudflare Pages; no server required in v1.
- Clean architecture with separate modules: `engine/` (worker, query runner, validator), `visualizer/` (stage computation + animation components), `content/` (level files + loader), `store/` (ProgressStore interface + localStorage implementation), `ui/`.

## PRODUCTION READINESS (all required)
- Safety: queries only run inside the sandboxed worker; enforce a per-query timeout (terminate and restart the worker on infinite loops/heavy queries), row-count output caps, and block dangerous statements (only allow SELECT/WITH queries; no PRAGMA/ATTACH/DDL/DML from the learner).
- Reliability: error boundaries, graceful handling of worker crashes, and localStorage failure/quota (fall back to in-memory with a notice). Version the stored progress schema with migrations.
- Performance: lazy-load the WASM and the heavy visualizer, code-split per route, Lighthouse >= 90 on Performance/Accessibility/Best Practices/SEO, and cache WASM assets properly.
- Security: strict CSP headers (allow wasm), security headers, no inline secrets, dependency audit clean.
- SEO and sharing: per-level pages with metadata, OpenGraph images, sitemap, robots.txt, and a good landing page that explains the product and lets someone try Level 1 immediately without any signup.
- Analytics: privacy-friendly and optional (Plausible or similar, env-flag controlled), with no cookies and no personal data.
- Testing: unit tests (Vitest) for the validator, the stage computation, the parser edge cases and the progress store; e2e tests (Playwright) for the core flow: open level -> write query -> visualize -> pass -> XP updates. All 50 reference solutions must be automatically verified by a test that runs them against their seed data and checks they pass their own validator.
- Quality gates: ESLint + Prettier + `tsc --noEmit` + tests in a GitHub Actions CI workflow; fail the build if a level file is invalid.
- DX: README with setup, architecture diagram (mermaid), how to add a new level, and the deploy steps for sqlempire.mauryai.ai (including the DNS/CNAME record for the subdomain). Include `.env.example`.

## BUILD ORDER (work in this order, committing at each milestone)
1. Project scaffold, design system, layout shell, CI.
2. SQL worker + safe runner + validator + 5 sample levels (end to end, with tests).
3. Visualizer v1 for SELECT/WHERE/ORDER BY/LIMIT, then extend to JOIN, GROUP BY/HAVING, subqueries and window functions.
4. Level 0 tutorial and the full 50-level content, with the reference-solution test suite.
5. Gamification layer: map, XP, ranks, streak, stars.
6. Polish: accessibility pass, mobile pass, performance pass, SEO, landing page.
7. Final checklist: run all tests, Lighthouse, and a manual smoke test; write DECISIONS.md and a KNOWN_LIMITATIONS.md.

## DEFINITION OF DONE
A first-time visitor with no SQL knowledge can open the site, finish Level 0, solve Level 1 by writing `SELECT`, watch an animated step-by-step visualization of their query, earn XP, and continue through levels, all without signing up, on desktop and on mobile. All tests pass and the app is deployable with a single command.

Start by writing a short plan, then execute it milestone by milestone. Do not stop at a prototype; deliver production-quality code.
