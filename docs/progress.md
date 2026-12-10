# Progress

Everything is saved in the browser's localStorage, so it is per browser and clearing site data resets it.

| Key | Store | What it holds |
| --- | --- | --- |
| `sqlempire:progress` | `store/use-progress.ts` through the `ProgressStore` interface | Per problem: solved, attempts, hints used, last query |
| `sqlempire:learn` | `store/use-learn.ts` | Per lesson: the tasks passed |
| `sqlempire:layout` | `store/use-layout.ts` | Panel widths and folds |

## Problem progress

- Behind the async `ProgressStore` interface (`store/types.ts`), with a localStorage implementation that
  falls back to memory when storage fails, so a backend can replace it without touching the UI.
- Versioned with migrations (`store/migrations.ts`), version 3 today. Empire-era progress is dropped,
  keeping only settings. Corrupt data is set aside under `sqlempire:progress:corrupt`.
- Shown as solved ticks, per-section counts, "N / 50 solved" in the header and a Continue button to the
  next unsolved problem.

## Lesson and layout state

Both are Zustand stores persisted with manual hydration after mount, so the server render and the first
client render agree. `useLearnHydration()` loads lesson progress in any component that reads it. The layout
store is version 2: version 1 also stored a panel order, which is now dropped.
