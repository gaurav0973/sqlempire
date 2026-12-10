# Architecture

A statically exported Next.js (App Router) site in strict TypeScript, with Tailwind v4, Zustand,
framer-motion and Zod. Every page is pre-rendered at build time from validated JSON; in the browser, SQL
runs in a Web Worker.

```mermaid
flowchart LR
  subgraph Build["Build time (Node)"]
    JSON["content/*.json"] --> Loader["content/loader.ts<br/>Zod + cross-file checks"]
    Loader --> Validate["scripts/validate-content.ts<br/>runs every solution"]
    Loader --> Demo["scripts/build-demo.ts<br/>homepage demo"]
    Loader --> Pages["static pages"]
  end
  subgraph Browser
    UI["ui/ + store/"] -->|Comlink| Worker["engine/sql.worker.ts<br/>sql.js"]
    Worker --> Viz["visualizer/<br/>stages and flow"]
  end
  Pages --> UI
```

## Folders

| Path | Responsibility |
| --- | --- |
| `content/` | The data and its rules: problem, lesson, interview, theory and glossary JSON, the Zod schema, the loader, homepage copy (`home.ts`), table helpers (`tables.ts`) |
| `engine/` | Running SQL: worker, client with watchdog, guard, session, validator, friendly errors ([engine.md](./engine.md)) |
| `visualizer/` | Clause parser, stage computation, the canvas flow model ([visualizer.md](./visualizer.md)) |
| `store/` | Saved progress and the page stores ([progress.md](./progress.md)) |
| `ui/canvas/` | The shared workspace: `canvas-workspace`, `editor-pane`, `prev-next-nav`, `panel-layout`, `flow-canvas`, `use-flow` ([workspace.md](./workspace.md)) |
| `ui/problem/` | The problem page: workspace wiring, problem panel, output, tables panel |
| `ui/learn/` | The lesson pages: list, workspace wiring, lesson panel, tasks, output, done card ([learn.md](./learn.md)) |
| `ui/interview/` | The Interview page: the filterable list and the question item ([interview.md](./interview.md)) |
| `ui/theory/` | The Theory page list ([theory.md](./theory.md)) |
| `ui/home/` | Homepage sections, demo and hero buttons ([homepage.md](./homepage.md)) |
| `ui/chai/` | ChaiUI theme pieces, registry components (`ui/`) and landing blocks (`blocks/`) ([design.md](./design.md)) |
| `ui/` (root) | Small shared pieces: primitives, icons, editor, editor-styled text (`code-text`), result table, errors, verdict |
| `app/` | Routes only: `/`, `/learn`, `/learn/[slug]`, `/problems`, `/problems/[slug]`, `/interview`, `/theory`, error and not-found |
| `scripts/` | Build steps: content validation, homepage demo, copying the WASM |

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
  client, so either can be replaced without touching the UI.
- **No dead code.** A test or the type checker should fail when something is removed; unused exports and
  files are deleted rather than kept "just in case".
