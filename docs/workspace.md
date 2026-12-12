# Workspace

The three-panel page that problems and lessons share: a left panel, the canvas, and the editor. The shell is
`ui/canvas/canvas-workspace.tsx`; each page supplies its own left panel and check action
([architecture.md](./architecture.md#code-rules)).

## One play store, two kinds of page

`store/use-play.ts` runs, previews and checks a query for both pages, and does not know which kind it is
driving. The page hands it a **sink** (`store/sinks.ts`) that decides what a result means: a problem's sink
saves the editor text, counts attempts and solves the problem; a lesson's sink only marks the task done.
Checking is done by the server: the page also hands the store a **checker** (`store/checker.ts`) that posts
the query to the problem's or the lesson task's check route ([api.md](./api.md)). The browser never has the
solutions. Add a third kind of page by writing a third sink, not by branching in the store. The rules are tested
without React or the engine in `store/sinks.test.ts`.

## Panels

- Resize by dragging a divider or with the arrow keys on it; double-click to reset. Fold a side panel to a
  thin strip. The order is fixed: left panel, canvas, editor.
- Widths and folds are remembered ([progress.md](./progress.md)). Below the large breakpoint the panels stack, and a "Jump to the canvas" link at the top skips
  the first panel.
- Alt+1, Alt+2 and Alt+3 jump to the left panel, the canvas and the editor, opening a folded panel first.

## Left panel on a problem

Tabs: **Problem** (statement, return columns, order rule, tables), **Tables** (every row, with key
markers), **Hints** (revealed one at a time; their text comes from `POST /api/problems/[slug]/hints`, which saves the
reveal), **Concepts** ([concepts.md](./concepts.md)) and **Submissions** (the learner's past submissions from
`GET /api/submissions`, newest first; any one can be put back in the editor). Prev and next
links run along the bottom. A lesson's left panel is in [learn.md](./learn.md).

## Editor

CodeMirror 6 with SQL highlighting. Completion offers the tables, the columns of the tables in scope (aware
of aliases and joins, qualifying a column that exists in two tables) and common functions. It inserts plain
names, never quoted ones, because the SQLite dialect's backtick quoting made names look like strings. Tab
accepts. Ctrl/Cmd+Enter runs and replays; adding Shift submits (or checks a lesson task). Reset puts the
starter query back.

Run, Submit (or the task check) and Reset are in a bar at the top of the editor panel; the shortcuts are not
printed on the page. Under the editor a problem shows the Result of the last run in a single scroll area; a divider between the
editor and the result can be dragged (or moved with the up and down arrow keys, double-click to reset). What a submission said (the
verdict, with the diff, and the solved banner with the link to the next problem) is a **Feedback tab in the
left panel**: it appears after the first submission and opens by itself each time a new one comes back
([engine.md](./engine.md#checking-an-answer)). A lesson shows its verdict above the result instead.

## Canvas

- **Live:** it redraws about 350 ms after typing stops. Half-typed SQL keeps the last good picture with a
  short note.
- **Replay:** each new picture replays left to right with a camera that follows the data, at most about
  12 seconds. It ends on the whole chain when that is still readable (zoom 60% or more), so the source table
  stays in view, and on the result card when the chain is too wide. Panning or zooming yourself stops the
  camera; Fit hands it back.
- **Links and verdicts:** dashed curves link each row to its source rows. A JOIN's columns are coloured by
  source table, unmatched rows are marked "no match", GROUP BY buckets are coloured bands, and a row removed
  by WHERE, HAVING, DISTINCT or LIMIT is struck through in place with a pill.
- **Explain:** hovering or focusing a card shows its one-sentence explanation and highlights its clause in
  the editor.
- **Controls:** scroll to zoom (on the homepage demo, which sits in a scrolling page, Ctrl or Cmd plus scroll or a pinch zooms instead), drag to pan, double-click to fit, full screen. Keys on the canvas: arrows pan,
  `+` and `-` zoom, `0` fits, `[` and `]` step through clauses, `R` replays, `F` toggles full screen, `?` lists
  the shortcuts.
- **Reduced motion** turns the animations and camera glides off.

It is plain DOM (a scaled and translated world `div`, absolutely placed rows, an SVG layer for links, Web
Animations for flights): simple, accessible and easy to restyle.
