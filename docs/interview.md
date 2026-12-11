# Catches (the interview questions)

The SQL questions interviewers ask, one set per lesson, with a short answer each. They live in two places,
both reading one file: the Catches page (route `/interview`, the last tab, after Learn, Practice and Theory)
lists all of them, and each lesson's Learn tab ends with its own.

**They live in the database** (table `catch_questions`) and are edited from the admin dashboard, Questions tab:
add, change, move up or down inside a lesson, delete. `content/interview.json` is the seed and a backup, not what
the site reads once the table has rows. See [dashboard.md](./dashboard.md#questions-in-the-database).

The theory questions (keys, transactions, indexes) are separate: see [theory.md](./theory.md).

## The page

- Questions are grouped under the lesson that teaches the topic, in lesson order, and open to their answer.
- A filter shows only concepts, queries or traps.
- Each opens with its short answer, an example query if there is one, and a link to the lesson: "Read lesson N"
  for a concept, "Practise in lesson N" for a query or a trap. The lesson has the tables and the canvas, so
  the page itself has no editor.
- A lesson's last block ("Interviewers ask") links to the page, at that lesson's group.
- Under the title a one-line note says how the page differs from Theory and Practice, and a closing card at
  the bottom links to both (`ui/cross-links.tsx`, shared with the Theory and Practice pages).
- The recursive CTE question does not say what the canvas can draw; that is stated once, in
  [visualizer.md](./visualizer.md#limitations).

## Format

The same fields in the table, in `content/interview.json` (the seed and the Download file) and in the
schema `InterviewQuestionSchema`: an array in lesson order, each with

- `id`: its position, from 1 in the file (in the database an id is just a stable number; order comes from the
  lesson and a `position`);
- `lesson`: the slug of the lesson that teaches the topic;
- `kind`: `concept` (explain it), `query` (write it) or `trap` (spot the bug);
- `question` (up to 200 characters) and `answer` (up to 360), with `backticks` for code;
- `example`: an optional query that shows the answer.

## Rules

- **Each question appears once.** If two topics could host a question, it sits in the later one, where the
  learner has all the pieces. A test rejects the same question twice.
- **Every lesson has at least one,** and the ids run in lesson order (the loader and a test check both, on the
  seed file).
- **Examples run.** `content/interview.test.ts` runs each example on its lesson's own tables, so an example
  cannot go stale. That test covers the seed file only: a catch added on the dashboard is checked for its shape
  (`content/question-rules.ts`) but its example is not run, so try it on the lesson's canvas first. Download the
  list and run `npm test` to check everything.
- **The lesson teaches, the page rehearses.** A lesson walks through a technique; the answer here is the
  short version to say aloud. Keep answers to the reason, and do not copy the lesson's walkthrough.
- **Checked on SQLite,** the engine on the site. Where it differs from MySQL (which LeetCode uses), the answer
  says so.

## How the questions were chosen

From public interview-question lists, then narrowed to those that fit a lesson's topic and can be shown on its
tables: [Toptal](https://www.toptal.com/developers/sql/interview-questions),
[DataCamp](https://www.datacamp.com/blog/top-sql-interview-questions-and-answers-for-beginners-and-intermediate-practitioners),
[DataCamp on joins](https://www.datacamp.com/blog/top-sql-joins-interview-questions),
[LearnSQL on GROUP BY](https://learnsql.com/blog/group-by-sql-interview-questions/),
[LearnSQL on window functions](https://learnsql.com/blog/sql-window-functions-interview-questions/),
[Coddy on subqueries and CTEs](https://coddy.tech/interview-questions/sql/subqueries-ctes),
[Exponent on GROUP BY and HAVING](https://www.tryexponent.com/courses/sql-interviews/sql-group-by-having),
[PracHub on the `NOT IN` NULL trap](https://prachub.com/resources/sql-in),
[modern-sql on three-valued logic](https://modern-sql.com/concept/three-valued-logic),
[the MySQL manual on aliases in WHERE](https://dev.mysql.com/doc/en/problems-with-alias.html) and
[AlgoMaster on the Nth highest value](https://algomaster.io/learn/sql-interview/nth-highest-value).

Where the research did not settle a point, the answers stay careful:

- No source covered whether to discourage `SELECT *`, so there is no question about it. Add one only with a
  source.
- Whether `TRUNCATE` can be rolled back differs by engine and the sources disagree on some versions, so the
  answer says "depends on the engine".
- Speed claims (CTE against subquery, `UNION` against `UNION ALL`) depend on the engine and the browser engine
  cannot show them, so the answers state the rule and give no benchmark.
- A few questions have no direct source: standard behaviour the searches did not cover (for example how
  `AVG` treats empty values).
- Gaps and islands (three days in a row) is the heaviest question; its answer gives the idea only.

## Adding a question

Append it in lesson order, renumber the ids after it, and run `npm run check`.
