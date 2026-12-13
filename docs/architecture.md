# Architecture

A Next.js (App Router) site in strict TypeScript, with Tailwind v4, Zustand, framer-motion and Zod, on the
server runtime ([deployment.md](./deployment.md)). The content pages are pre-rendered at build time from
validated JSON; sign-in is Clerk, progress is saved to Neon through Drizzle; in the browser, SQL runs in a
Web Worker.

```mermaid
flowchart LR
  subgraph Build["Build time (Node)"]
    JSON["content/*.json"] --> Loader["content/loader.ts<br/>Zod + cross-file checks"]
    Loader --> Validate["scripts/validate-content.ts<br/>runs every solution"]
    Loader --> Demo["scripts/build-demo.ts<br/>homepage demo"]
    Loader --> Pages["prerendered pages"]
  end
  subgraph Browser
    UI["ui/ + store/"] -->|Comlink| Worker["engine/sql.worker.ts<br/>sql.js"]
    Worker --> Viz["visualizer/<br/>stages and flow"]
  end
  Pages --> UI
  UI -->|"/api/progress"| API["app/api + db/<br/>Clerk session, Drizzle, Neon"]
```

## Folders

| Path | Responsibility |
| --- | --- |
| `content/` | The data and its rules: problem, lesson and glossary JSON, the seed files for theory and catches, `question-rules.ts` and `questions.ts` (the cached readers), `views.ts` (what a problem or lesson page shows), the Zod schema, the loader, homepage copy (`home.ts`), table helpers (`tables.ts`) |
| `engine/` | Running SQL: worker, client with watchdog, guard, session, validator, friendly errors ([engine.md](./engine.md)) |
| `visualizer/` | Clause parser, stage computation, the canvas flow model ([visualizer.md](./visualizer.md)) |
| `store/` | Saved progress and the page stores ([progress.md](./progress.md)) |
| `ui/canvas/` | The shared workspace: `canvas-workspace`, `editor-pane`, `prev-next-nav`, `panel-layout`, `flow-canvas`, `use-flow` ([workspace.md](./workspace.md)) |
| `ui/problem/` | The problem page: workspace wiring, problem panel, output, tables panel |
| `ui/learn/` | The lesson pages: list, workspace wiring, lesson panel, tasks, output, done card ([learn.md](./learn.md)) |
| `ui/interview/` | The Catches page (route `/interview`): the filterable list and the question item ([interview.md](./interview.md)) |
| `ui/theory/` | The Theory page list ([theory.md](./theory.md)) |
| `ui/admin/` | The dashboard: one file per tab, the side menu (`admin-nav`), shared pieces and the count-up hook ([dashboard.md](./dashboard.md)) |
| `ui/profile/` | The profile page and the activity graph ([profile.md](./profile.md)) |
| `ui/home/` | Homepage sections, demo and hero buttons ([homepage.md](./homepage.md)) |
| `ui/chai/` | ChaiUI theme pieces, registry components (`ui/`) and landing blocks (`blocks/`) ([design.md](./design.md)) |
| `ui/` (root) | Small shared pieces: `use-json` (reads and writes to the API), primitives, icons, editor, editor-styled text (`code-text`), result table, errors, verdict |
| `app/` | Routes only: `/`, `/learn`, `/learn/[slug]`, `/problems`, `/problems/[slug]`, `/interview`, `/theory`, `/profile`, `/dashboard` (admins only), `/sign-in`, `/sign-up`, `robots.txt` and `sitemap.xml`, the API (`/api/progress`, `/api/content/[kind]`, `/api/admin/*`, `/api/visit`, `/api/announcement`), the icons and manifest, error and not-found |
| `lib/` | Pure shared logic with no framework: progress merge and diff (`progress-sync`), streaks (`streak`), small helpers |
| `db/` | The database: Drizzle schema, lazy Neon client, queries, row mappers ([database.md](./database.md)). Server only |
| `drizzle/` | Generated SQL migrations (`npm run db:generate`); applied with `npm run db:migrate` |
| `next.config.ts` | Security headers on every response (nosniff, no framing, short referrer, no camera, microphone or location) |
| `proxy.ts` | The sign-in gate: which routes are public ([auth.md](./auth.md)) |
| `scripts/` | Build steps: content validation, homepage demo, slug list, copying the WASM, regenerating the logo files |

## Code rules

- **One job per module.** A route loads data and renders one component. A workspace file wires a page to
  the stores and fills the shared shell; panels render one panel; stores hold state; `engine/` and
  `visualizer/` never import React.
- **Shared, not copied.** Problems and lessons use the same `CanvasWorkspace` (panels, canvas, live
  preview, shortcuts), `EditorPane` (editor, Run, the check action, Reset) and `PrevNextNav`. Table shapes
  for the canvas, the engine and the editor come from `content/tables.ts`. Problems and lessons load through
  one numbered-file reader in the loader.
- **Open for extension.** A new kind of page plugs into `CanvasWorkspace` with its own left panel and its own
  check action, without changing the shell. A new kind of content adds a schema and a check to the loader.
- **The loader stays on the server.** `content/loader.ts` reads files with `node:fs`, so an ESLint rule
  rejects importing it from `ui/`, `store/` or `visualizer/`. A page loads the data and passes it down as props.
- **Depend on interfaces.** Progress goes through the `ProgressStore` interface, SQL through the engine
  client, so either can be replaced without touching the UI. The browser copy of progress is the one the
  screens use; the account copy is synced behind it.
- **Problems, lessons and concepts are files; theory and catches are database rows.** Problems, lessons and
  the glossary stay in `content/` (reviewed in git, checked at build time: every solution is run). The theory
  questions and the catches are in the database so an admin can edit them from the dashboard without a
  deploy; `content/theory.json` and `content/interview.json` seed them and stand in when there is no database
  (`content/questions.ts`). The rest of the database is per-learner data and the admin's own records.
- **The browser never gets the answers.** Pages pass `PublicProblem` and `PublicLesson`
  (`toPublicProblem`, `toPublicLesson`): no solutions, no hints. Answers are checked by the server and
  every route is listed in [api.md](./api.md). Lint stops `ui/` and `store/` importing `db/`,
  `engine/server-check` or `lib/http`.
- **No dead code.** A test or the type checker should fail when something is removed; unused exports and
  files are deleted rather than kept "just in case".
