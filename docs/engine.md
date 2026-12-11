# Engine: running SQL in the browser

sql.js (SQLite compiled to WebAssembly) runs inside a Web Worker, reached through Comlink. The WASM is loaded
lazily, and its file name carries the sql.js version so it can be cached forever.

## Safety

- Learner SQL runs only in the worker.
- A statement guard (`engine/guard.ts`) allows SELECT and WITH, plus DELETE on the mutation problem, and
  caps a query at 10,000 characters.
- The database is read-only (`PRAGMA query_only`); a DELETE runs on a scratch copy.
- Row caps (`LIMITS` in `engine/types.ts`): 1,000 rows shown, 5,000 compared when checking, 200 per
  visualizer stage.
- A main-thread watchdog terminates and restarts the worker on timeout, and recovers from a crash.

## SQLite versus MySQL

LeetCode accepts MySQL. The gaps are closed where it is cheap:

- added as functions: `DATEDIFF`, `DATE_FORMAT`, `YEAR`, `MONTH`, `DAY`, `CHAR_LENGTH`, `REGEXP`;
- already in the SQLite build (3.54, checked with `SELECT IF(1,2,3), CONCAT('a','b')`): `IF`/`IIF`, `CONCAT`,
  window functions. No wrapper is needed, and no error hint should say otherwise;
- not closed: integer division truncates in SQLite, so `7 / 2` is `3`. The glossary's "integer division"
  entry covers it on the problems where it matters.

This section is the one place that states the MySQL and SQLite differences. The site shows them once, in
the homepage FAQ ("Will my answers work on LeetCode?"); each problem page has a short note that links
there instead of repeating them.

## Checking an answer

Answers are checked **on the server**, which alone has the reference solutions: the browser's worker only
runs and draws queries. The server runs the same `LevelSession` in a Node worker thread
(`engine/check-job.ts`, `engine/check-worker.ts`, `engine/server-check.ts`); see [api.md](./api.md#checking-answers-on-the-server).

`engine/validator.ts` compares the learner's result with the reference solutions and reports exactly what
differs: wrong columns, wrong row count, missing or extra rows (with a diff), or wrong order on problems
where order matters. SQLite errors are translated into plain English with a suggested fix
(`engine/errors.ts`), including the closest name for a misspelt column or function.
