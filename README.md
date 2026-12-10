# SQL Empire

[![CI](https://github.com/gaurav0973/sqlempire/actions/workflows/ci.yml/badge.svg)](https://github.com/gaurav0973/sqlempire/actions/workflows/ci.yml)

The 50 problems of LeetCode's Top SQL 50, each with a visualizer that shows every step your query takes:
FROM and JOIN, WHERE, GROUP BY, HAVING, SELECT, DISTINCT, ORDER BY, LIMIT, UNION and window functions.
Everything runs in the browser (SQLite compiled to WebAssembly), with no sign-up and no server.

Each problem opens in a three-panel workspace: the problem on the left, an animated canvas in the middle and
the SQL editor on the right. The canvas draws your query as a left-to-right chain of tables (the input
tables, one table per clause, then the output) and replays it step by step, with a camera that follows the
data. Panels can be resized and folded (their order is fixed), and the whole page works from the keyboard.

Before the problems, a Learn track (SELECT, WHERE, JOIN so far) teaches one idea at a time on a tiny
database, on the same canvas, with tasks that check themselves. The homepage explains the product and plays a
real run of problem 8.

- Same problems, order, sections, table and column names as the study plan, so answers carry over.
- Statements and sample data are written for this site; each problem links to the original.
- Not affiliated with LeetCode.

Product spec: [`docs/SPEC.md`](docs/SPEC.md). Architecture and status: [`docs/PLAN.md`](docs/PLAN.md).
Problem list: [`docs/question.md`](docs/question.md).

## Setup

Requires Node.js 20.9 or newer.

```bash
npm install
cp .env.example .env.local   # optional: site URL and analytics
npm run dev                  # http://localhost:3000
```

`predev` copies the sql.js WASM into `public/sqljs/` and generates the landing page demo.

## Scripts

| Command                    | What it does                                                                                                                                |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`              | Development server                                                                                                                          |
| `npm run build`            | Validates content, generates the demo, then builds the static site into `out/`                                                              |
| `npm start`                | Serves `out/` on port 3000                                                                                                                  |
| `npm run content:validate` | Checks every problem file and runs every reference solution (`-- --viz` also reports solutions the visualizer can't step through)           |
| `npm test`                 | Unit tests (Vitest): engine, validator, guard, visualizer, progress store                                                                   |
| `npm run check`            | Content validation, typecheck, lint, format check and unit tests; CI runs this and the build on every push to `main` and every pull request |
| `npm run test:e2e`         | Playwright against the built site (no e2e specs are written yet)                                                                            |

## Architecture

```mermaid
flowchart LR
  subgraph Build["Build time (Node)"]
    JSON["content/problems/*.json"] --> Loader["content/loader.ts<br/>Zod validation"]
    Loader --> Validate["scripts/validate-content.ts<br/>runs every solution"]
    Loader --> Demo["scripts/build-demo.ts<br/>landing demo stages"]
    Loader --> Pages["Next.js static export<br/>/, /problems, /problems/[slug]"]
  end
  subgraph Browser
    UI["ui/ + store/<br/>React, Zustand"] -->|Comlink| Worker["engine/sql.worker.ts<br/>sql.js (SQLite WASM)"]
    Worker --> Session["engine/session.ts<br/>guard, run, check, visualize"]
    Session --> Viz["visualizer/compute.ts<br/>derived query per stage"]
    Viz --> Flow["visualizer/flow.ts<br/>stages to a chain of tables"]
    Flow --> Canvas["ui/canvas/<br/>panels, canvas, camera"]
    UI --> Store["store/local-store.ts<br/>localStorage progress"]
  end
  Pages --> UI
```

| Path          | Responsibility                                                                                                                                                            |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `content/`    | Problem JSON (one file per problem), Learn lessons (`learn/`), the concept glossary (`concepts.json`), Zod schema, loader, landing demo                                   |
| `engine/`     | sql.js bootstrap, MySQL-compatible functions, statement guard, validator, friendly errors, worker and client with timeouts                                                |
| `visualizer/` | Clause parser, stage computation (including UNION and DELETE), the flow model for the canvas (`flow.ts`), and the older step player                                       |
| `store/`      | `ProgressStore` interface, localStorage/memory implementations, migrations, Zustand stores, panel layout (`use-layout.ts`)                                                |
| `ui/`         | App components; `ui/canvas/` is the workspace (panels, canvas, flow workspace); `ui/chai/` holds ChaiUI registry components and `ui/chai/blocks/` the landing-page blocks |
| `lib/`        | `canvas.ts` lists the problems that open in the canvas workspace (all 50)                                                                                                 |
| `app/`        | Routes: `/` (landing), `/learn` and `/learn/[slug]` (lessons), `/problems` (list), `/problems/[slug]` (workspace)                                                         |

## Adding or editing a problem

Problems are data. Each one is `content/problems/NN-slug.json`, where `NN` is its position (01 to 50) and
`slug` is the LeetCode slug (the "open on LeetCode" link is built from it). The schema is in
`content/schema.ts`. The fields that matter most:

- `section`, `difficulty`, `leetcodeId`
- `task`: the statement, in our own words. Separate paragraphs with a blank line. Don't restate the sort
  order (the Order row shows `orderNote`) or explain SQL (that is the glossary's job).
- `returns`: the exact output columns, in order. The build fails if a solution returns different ones.
- `orderNote` and `orderMatters`: set both when row order is part of the answer.
- `tables`: columns (`INTEGER`, `REAL`, `TEXT`, `DATE`, with `pk`, `nullable`, `references`) and rows.
  Use LeetCode's table and column names; write your own rows, and include the edge cases the problem is about.
- `hints`: exactly three. The first two are steps for this problem; the third is the full answer, shown as code.
- `starterQuery`
- `concepts`: up to six names from `content/concepts.json`, in the order they matter. They fill the
  Concepts tab. If the problem needs an idea the glossary lacks, add an entry there rather than explaining it
  in the problem.
- `solutions`: one or more reference solutions. When there are several, each is checked against the
  others, so writing two different approaches catches mistakes.
- `kind: "mutation"` plus `checkQuery` for a problem that asks for a DELETE.

Then add the slug to `lib/canvas.ts` and run `npm run content:validate -- --viz` and `npm test`. The canvas
test (`visualizer/canvas-problems.test.ts`) fails if a problem is not on the canvas, or has a starter query
or reference solution the canvas cannot draw. The loader fails the build on a concept name that is not in the
glossary.

## Concepts and lessons

Every SQL idea is explained once, in `content/concepts.json`: a `name`, a `body` of one or two sentences
(at most 240 characters), an optional `example`, and an optional `lesson` slug that links to the Learn lesson
teaching it in full. A problem's Concepts tab shows the entries its `concepts` list names, so the same idea
reads the same everywhere and is never re-explained. `content/concepts.test.ts` fails on an entry no problem
uses.

Learn lessons are `content/learn/NN-slug.json`: a `title`, a `summary` for the lesson list, 2 to 8 short
`intro` sections (body at most 320 characters, optional `example`), sample `tables`, a `starterQuery`, up to
six `tasks` (each with its own solution) and the `practice` problems to try next.

In all of this text (tasks, hints, glossary, lessons), wrap SQL, table and column names in backticks:
`` `LEFT JOIN` ``, `` `customer_id` ``, `` `'Y'` ``. The left panel renders them as highlighted code chips,
coloured like the editor, and shows every `example` (and the third hint) as a read-only editor block with
line numbers (`ui/code-text.tsx`). A test checks that backticks are balanced.

## Deploying

`npm run build` writes a fully static site to `out/`; any static host works.

- **Vercel:** `npm run deploy` (runs `vercel deploy --prod`). Set `NEXT_PUBLIC_SITE_URL` in the project settings.
- **Cloudflare Pages:** build command `npm run build`, output directory `out`.
- **Custom domain `sqlempire.mauryai.ai`:** add the domain in the host's dashboard, then create a DNS record at
  the `mauryai.ai` DNS provider: `CNAME sqlempire → cname.vercel-dns.com` for Vercel, or
  `CNAME sqlempire → <project>.pages.dev` for Cloudflare Pages.

Security headers (CSP allowing `wasm-unsafe-eval`, and so on) are not set up yet: there is no `vercel.json` or
`public/_headers`, and `scripts/postbuild-csp.ts` is an empty stub. See `docs/PLAN.md`.

## Environment

See `.env.example`: `NEXT_PUBLIC_SITE_URL` (canonical URLs and OpenGraph) and the optional Plausible analytics
variables. Analytics are off unless `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` is set; no cookies, no personal data.
