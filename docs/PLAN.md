# SQL Empire — Build Plan

Spec: [`SPEC.md`](./SPEC.md). Decisions: [`../DECISIONS.md`](../DECISIONS.md).

## Architecture in one paragraph

A statically exported Next.js (App Router) site. Every level page is pre-rendered at build time from a
Zod-validated JSON file. In the browser, a Web Worker (Comlink) hosts sql.js (SQLite/WASM); all learner
SQL runs there, behind a statement guard (SELECT/WITH only), an output row cap and a main-thread
watchdog that terminates and respawns the worker on timeout. The visualizer slices the learner's SQL
into clauses with a small tokenizer (exact source ranges for editor highlighting), uses
node-sql-parser for structure (joins, aggregates, windows), and runs *derived queries* for each logical
stage (FROM/JOIN → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT). Rows are matched
between stages by value (multiset), which is exact for animation purposes. Progress lives behind an
async `ProgressStore` interface (localStorage, falling back to memory), versioned with migrations.

## Modules

| Path | Responsibility |
| --- | --- |
| `engine/` | sql.js bootstrap, statement guard, capped executor, validator, friendly errors, worker + client |
| `visualizer/` | clause tokenizer, stage planner/computation (pure, testable in Node), animated stage components, player |
| `content/` | level + dataset JSON, Zod schema, loader, build-time manifest generation |
| `store/` | `ProgressStore` interface, localStorage/memory implementations, migrations, XP/rank/streak/stars rules, Zustand stores |
| `ui/` | design-system primitives and app components (editor, panels, map, tables) |
| `app/` | routes: `/`, `/learn`, `/level/[id]`, sitemap, robots, OG images |

## Milestones (one commit each)

1. **Scaffold** — static export config, design tokens (maroon/gold/parchment, type + spacing scale), fonts, theme toggle, layout shell, ESLint/Prettier/Vitest/Playwright config, GitHub Actions CI.
2. **Engine** — worker + Comlink client, guard, timeout/respawn, row caps, validator with diff feedback, friendly errors, 5 sample levels playable end to end, unit tests.
3. **Visualizer** — tokenizer + stage computation for SELECT/WHERE/ORDER BY/LIMIT, then JOIN (incl. LEFT/self), GROUP BY/HAVING/aggregates, DISTINCT, CTEs/subqueries, window functions; animated player with full controls and editor clause highlight; graceful fallback.
4. **Content** — Level 0 interactive tutorial + 50 original levels across 7 territories; reference-solution test suite.
5. **Gamification** — territory map, unlocks + jump ahead, XP, ranks, streak, stars, celebrations.
6. **Polish** — a11y, mobile, performance (lazy WASM/visualizer), SEO (metadata, OG images, sitemap, robots), landing page, CSP/security headers, analytics flag.
7. **Ship** — full test run, Lighthouse, smoke test, README (mermaid, add-a-level, deploy + DNS), DECISIONS.md, KNOWN_LIMITATIONS.md.
