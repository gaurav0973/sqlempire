# Progress

What a learner has done is saved in two places: the browser (always) and their account (when signed in).
The screens read and write only the browser copy, so nothing waits on the network; a sync layer keeps the
account copy up to date. How that works is in [database.md](./database.md).

| Key | Store | What it holds |
| --- | --- | --- |
| `sqlempire:progress` | `store/use-progress.ts` through the `ProgressStore` interface | Per problem: solved, attempts, hints used, last query. Per lesson: the tasks passed. Per day: submissions, solves and tasks. The visualizer speed |
| `sqlempire:owner` | `ui/progress-sync.tsx` | Which account this browser's progress belongs to, so a second person never inherits it |
| `sqlempire:layout` | `store/use-layout.ts` | Panel widths and folds (a device preference, not progress) |
| `chaiui-theme` | `ui/chai/theme-provider.tsx` | Light or dark (a device preference) |

Layout, theme and speed are never sent to the account.

## Progress (problems, lessons and days)

- One module, `store/use-progress.ts`, owns everything a learner has done. Lesson progress sits beside
  problem progress in one versioned blob, but never counts towards "N / 50 solved".
- Behind the async `ProgressStore` interface (`store/types.ts`). Three implementations: `LocalProgressStore`
  (localStorage, falling back to memory when storage fails), `MemoryProgressStore` (tests), and
  `SyncedProgressStore` (the browser copy plus the account, `store/synced-store.ts`). `attach` switches to
  the synced one after sign-in and `detach` switches back after sign-out.
- **Daily activity** (`activity`, keyed by the learner's local day) is counted by the store itself: every
  submission, every first solve and every first pass of a lesson task adds one. It feeds the streak and the
  profile graph ([profile.md](./profile.md)).
- One way to load it: call `useHydrateProgress()` in any component that reads progress.
- Versioned with migrations (`store/migrations.ts`), version 5 today (v5 added `activity`). Empire-era
  progress is dropped, keeping only settings. Lesson progress was once its own key, `sqlempire:learn`: it is
  read once from there when the main blob has none. Corrupt data is set aside under
  `sqlempire:progress:corrupt`.
- The rules (hint cap, first solve, task done, activity bump, next unsolved) are pure functions in
  `store/rules.ts`. The merge and diff between browser and account are pure functions in
  `lib/progress-sync.ts`.
- Shown as solved ticks, per-section counts, "N / 50 solved" in the header, a Continue button on the home
  page, ticks on finished lessons, and the profile page.

## Layout state

A Zustand store persisted with manual hydration after mount, so the server render and the first client
render agree. Version 2: version 1 also stored a panel order, which is now dropped.
