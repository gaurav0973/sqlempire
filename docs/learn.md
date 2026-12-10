# Learn

Short lessons that teach one idea at a time on a tiny sample database (SELECT, WHERE and JOIN so far), on
the same canvas and editor as a problem ([workspace.md](./workspace.md)).

## A lesson page

The left panel has two tabs:

- **Learn:** a few short sections, each a sentence or two with an optional example.
- **Try it:** small tasks, picked in any order. Check runs the query against the active task's own solution;
  a hint opens on request. When every task passes, the panel offers the lesson's practice problems and the
  next lesson.

The editor's check action is "Check task N" instead of a problem's Submit.

## File format

`content/learn/NN-slug.json`, schema `LessonSchema`:

- `title` and `summary` (the summary shows only in the lesson list);
- `intro`: 2 to 8 sections, each a `title`, a `body` of at most 320 characters and an optional `example`;
- `tables`, `starterQuery`;
- `tasks`: up to six, each with a `prompt`, an optional `hint` and its `solution`;
- `practice`: problem slugs to try next.

The loader applies the same file-name, numbering and table checks as for problems
([content.md](./content.md#build-checks)), and rejects a practice slug that does not exist.
`content/learn.test.ts` draws every starter and solution and passes every task against its own solution.

## Progress

Passed tasks are saved apart from problem progress, so lessons never count towards "N / 50 solved"
([progress.md](./progress.md)).
