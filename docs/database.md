# Database (planned)

Not built. This is the plan for moving a learner's progress from the browser to a database, and the one place
that records why the site cannot do that yet.

## Why it needs a server runtime

The site is a static export (`output: "export"`, see [deployment.md](./deployment.md)). A database, the Clerk
server helpers ([auth.md](./auth.md)) and payment webhooks ([payments.md](./payments.md)) all need server
routes, which a static export rejects. Before any of the three, the site has to move to a server runtime, with
the lesson, problem, interview and theory pages still generated at build time. Read
`node_modules/next/dist/docs/` first: this Next.js version differs from the usual one ([AGENTS.md](../AGENTS.md)).

## What exists today

- Problem progress goes through the `ProgressStore` interface (`store/types.ts`), which has two browser
  adapters: `LocalProgressStore` and `MemoryProgressStore`. `kind: "remote"` is reserved and unused.
- Lesson progress and layout skip that interface and persist straight to `localStorage`
  ([progress.md](./progress.md)).
- All progress is keyed by problem or lesson slug alone, with no owner.

## The plan

1. **Unify progress first.** One Progress module owns problem, lesson and settings progress behind one
   persistence interface, with one hydration entry point. The browser adapter stays the default, so the site
   keeps working without an account.
2. **Add the database as the second adapter.** Per-event writes (a solve, an attempt, a task done) instead of
   saving the whole blob, keyed by user id. This is what makes the seam real.
3. **Merge on sign-in.** Local progress is offered to the account once, never overwritten silently.
4. **Keep device state local.** Layout and theme are not user state and do not go to the database.

## Open choices (decide before building)

- Which database and host. Nothing is chosen. Prefer one that works with the chosen server runtime.
- The schema for attempts: store each attempt, or only counts and the best result.
- Whether the answer check stays in the browser (today) or moves to the server, which also hides the solutions
  ([payments.md](./payments.md) needs this for paid content).

## Rules

- Secrets live in environment variables and are listed, without values, in `.env.example`.
- No change to `store/` lands without tests for the new adapter and the merge.
