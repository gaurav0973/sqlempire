# Content: the 50 problems

Exactly the 50 problems in [question.md](./question.md), in the same order and the same seven sections:
Select; Basic joins; Basic aggregate functions; Sorting and grouping; Advanced select and joins;
Subqueries; Advanced string functions, regex and clauses.

## What matches LeetCode, and what is ours

- **Identical:** the problem, title, difficulty, table and column names, output columns and ordering rule,
  so an answer written here should be accepted on LeetCode.
- **Ours:** the statement (our own words), the sample rows (chosen to include each problem's edge cases)
  and the hints. Every problem shows its LeetCode number and links to the original. The site is not
  affiliated with LeetCode.

## File format

One file per problem, `content/problems/NN-slug.json`: `NN` is its position (01 to 50) and `slug` is the
LeetCode slug (the link is built from it). The schema is `ProblemSchema` in `content/schema.ts`.

- `section`, `difficulty`, `leetcodeId`.
- `task`: the statement. Paragraphs are separated by a blank line; code is in backticks
  ([concepts.md](./concepts.md#marking-code)). It says what to return, not how to sort (that is the Order
  row) and not how SQL works (that is the glossary).
- `returns`: the exact output columns, in order.
- `orderNote` and `orderMatters`: set both when row order is part of the answer.
- `tables`: columns (`INTEGER`, `REAL`, `TEXT`, `DATE`, with `pk`, `nullable`, `references`) and rows.
- `hints`: exactly three. The first two are steps for this problem; the third is the full answer.
- `starterQuery`: what the editor opens with.
- `concepts`: up to six glossary names, in the order they matter.
- `solutions`: one or more reference solutions.
- `kind: "mutation"` plus `checkQuery` for a problem that asks for a DELETE (only #46): the learner's
  statement runs on a fresh copy and the check query reads what is left.

## Build checks

- The loader rejects an invalid file, a file name that does not match its id and slug, ids that do not run
  1, 2, 3..., a duplicate slug, a section out of order, a table defined twice, a foreign key to a missing
  table, and a concept that is not in the glossary.
- `scripts/validate-content.ts` runs every reference solution on its own rows. Each must return the declared
  columns and at least one row, and when there are several, each must agree with the others (two different
  approaches catch mistakes a single one would not).
- `visualizer/canvas-problems.test.ts` draws every starter query and solution on the canvas.

## Adding a problem

Add the JSON file, then run `npm run content:validate -- --viz` (the flag also reports solutions the
canvas cannot draw) and `npm test`.
