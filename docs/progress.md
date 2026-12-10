# Progress

Everything is saved in the browser's localStorage, so it is per browser and clearing site data resets it.

| Key | Store | What it holds |
| --- | --- | --- |
| `sqlempire:progress` | `store/use-progress.ts` through the `ProgressStore` interface | Per problem: solved, attempts, hints used, last query. Per lesson: the tasks passed. The visualizer speed |
| `sqlempire:layout` | `store/use-layout.ts` | Panel widths and folds (a device preference, not progress) |

## Progress (problems and lessons)

- One module, `store/use-progress.ts`, owns everything a learner has done. Lesson progress sits beside
  problem progress in one versioned blob, but never counts towards "N / 50 solved".
- Behind the async `ProgressStore` interface (`store/types.ts`), with a localStorage implementation that
  falls back to memory when storage fails, so a backend can replace it without touching the UI
  ([database.md](./database.md)).
- One way to load it: call `useHydrateProgress()` in any component that reads progress.
- Versioned with migrations (`store/migrations.ts`), version 4 today. Empire-era progress is dropped,
  keeping only settings. Lesson progress was once its own key, `sqlempire:learn`: it is read once from
  there when the main blob has none. Corrupt data is set aside under `sqlempire:progress:corrupt`.
- The rules (hint cap, first solve, task done, next unsolved) are pure functions in `store/rules.ts`.
- Shown as solved ticks, per-section counts, "N / 50 solved" in the header, a Continue button on the home
  page, and ticks on finished lessons.

## Layout state

A Zustand store persisted with manual hydration after mount, so the server render and the first client
render agree. Version 2: version 1 also stored a panel order, which is now dropped.
