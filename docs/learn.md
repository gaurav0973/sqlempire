# Learn

Short lessons that teach one idea at a time on a tiny sample database, 19 of them from SELECT to window functions, on
the same canvas and editor as a problem ([workspace.md](./workspace.md)).

## A lesson page

The left panel has two tabs:

- **Learn:** a few short sections, each a sentence or two with an optional example.
- **Try it:** small tasks, picked in any order. Check runs the query against the active task's own solution;
  a hint opens on request. When every task passes, the panel offers the lesson's practice problems and the
  next lesson.

The editor's check action is "Check task N" instead of a problem's Submit. The Learn tab ends with the interview
questions about the topic, with a link to their answers ([interview.md](./interview.md)).

The lesson list groups the lessons under stage headings (Basics, Filter and sort, Summarise, More tools,
Queries within queries, Windows and changes).

## File format

`content/learn/NN-slug.json`, schema `LessonSchema`:

- `title`, `summary` and `stage` (both show only in the lesson list; neighbouring lessons with the same stage
  share one heading);
- `intro`: 2 to 8 sections, each a `title`, a `body` of at most 320 characters and an optional `example`;
- `tables`, `starterQuery`;
- `kind: "mutation"` plus `checkQuery` for a lesson whose tasks are DELETE statements (lesson 19), as for a
  mutation problem ([content.md](./content.md#file-format));
- `tasks`: up to six, each with a `prompt`, an optional `hint` and its `solution`;
- `practice`: problem slugs to try next.

The loader applies the same file-name, numbering and table checks as for problems
([content.md](./content.md#build-checks)), and rejects a practice slug that does not exist.
`content/learn.test.ts` draws every starter and solution and passes every task against its own solution.

## Progress

Passed tasks are saved apart from problem progress, so lessons never count towards "N / 50 solved"
([progress.md](./progress.md)).

## Plan: the full track

The goal is that a learner who finishes the track can solve any of the 50 problems. All 19 lessons below are
built, in this order.

### How the order was chosen

Public roadmaps and syllabi (sources at the end) agree on one shape, and the order below follows it:

1. **Read one table:** SELECT, WHERE, then sorting and trimming.
2. **Summarise it:** aggregate functions, GROUP BY, HAVING.
3. **Combine tables:** joins.
4. **Nest queries:** subqueries, then CTEs.
5. **Advanced:** window functions, last.

They also agree that learners must see early that a query runs in a different order from how it is written
(FROM and JOIN, WHERE, GROUP BY, HAVING, SELECT, ORDER BY, LIMIT). That is what explains why WHERE cannot use a
SELECT alias and why HAVING, not WHERE, filters on a count. The canvas already draws that order, so
the lesson on it (number 9) points at the canvas instead of teaching theory. Lessons 7 and 8 plant the seed:
each mentions where its clause sits in the order, and lesson 9 puts the whole sequence together.

Where this plan departs from the usual order, it follows the problems: LeetCode's list puts joins before
aggregates, so JOIN stays third (it is already built), and the second half of joins (self and cross joins) waits
until aggregates and CASE are known, because those problems need both.

### The lessons

Each row says what the lesson teaches (glossary entries, [concepts.md](./concepts.md)), and which problems
become solvable once it is done, counting every earlier lesson too. Every one of the 19 lessons takes about
ten minutes: 3 to 5 short sections, 3 or 4 tasks.

| #   | Slug         | Lesson                       | Teaches                                                   | Problems it opens | State |
| --- | ------------ | ---------------------------- | --------------------------------------------------------- | ----------------- | ----- |
| 1   | `select`     | SELECT                       | `SELECT`, `AS`                                            | none yet          | done  |
| 2   | `where`      | WHERE                        | `WHERE`, `AND / OR`                                       | 1, 3              | done  |
| 3   | `join`       | JOIN                         | `JOIN`, `LEFT JOIN`                                       | 6, 7              | done  |
| 4   | `filtering`  | More ways to filter          | `IS NULL`, `IN`, `BETWEEN`, `LIKE`, `%`, `LENGTH`         | 2, 5, 11          | done  |
| 5   | `sorting`    | Sorting and trimming         | `DISTINCT`, `ORDER BY`, `LIMIT / OFFSET`                  | 4, 15             | done  |
| 6   | `aggregates` | Counting and averaging       | `COUNT`, `SUM / AVG`, `MIN / MAX`, `COUNT DISTINCT`, `ROUND`, `integer division` | 25 | done  |
| 7   | `group-by`   | GROUP BY                     | `GROUP BY`                 | 8, 17, 23, 24, 27 | done  |
| 8   | `having`     | HAVING                       | `HAVING`, WHERE versus HAVING                             | 26, 31, 49        | done  |
| 9   | `order-of-execution` | How a query runs | the order: `FROM`/`JOIN`, `WHERE`, `GROUP BY`, `HAVING`, `SELECT`, `DISTINCT`, `ORDER BY`, `LIMIT / OFFSET` | none new (it ties lessons 1 to 8 together) | done  |
| 10  | `case`       | CASE and empty values        | `CASE`, `conditional aggregation`, `IFNULL / COALESCE`    | 14, 16, 19, 21, 32 | done  |
| 11  | `joins-more` | Self joins and cross joins   | `self join`, `CROSS JOIN`                                 | 10, 12, 13, 30    | done  |
| 12  | `dates`      | Working with dates           | `DATE`, `strftime`                                        | 9, 20             | done  |
| 13  | `strings`    | Working with text            | `SUBSTR`, `UPPER / LOWER`, `\|\|`, `REGEXP`, `GROUP_CONCAT` | 44, 45, 48, 50   | done  |
| 14  | `subqueries` | Subqueries                   | `scalar subquery`, `NOT IN`, `subquery in FROM`, `correlated subquery` | 18, 28, 29, 34, 37, 38, 47 | done  |
| 15  | `union`      | Stacking results             | `UNION ALL`                                               | 36, 39, 41        | done  |
| 16  | `cte`        | CTEs                         | `CTE`                                                     | 22                | done  |
| 17  | `windows`    | Window functions: ranking    | `window functions`, `PARTITION BY`, `DENSE_RANK`          | 42, 43            | done  |
| 18  | `windows-2`  | Window functions: neighbours and totals | `LAG / LEAD`, `running total`, `window frame`  | 33, 35, 40        | done  |
| 19  | `delete`     | Removing rows                | `DELETE`                                                  | 46                | done  |

Between them the lessons teach every glossary entry once and open all 50 problems. Entries that already
link to a lesson (`SELECT`, `AS`, `WHERE`, `AND / OR`, `JOIN`, `LEFT JOIN`) keep doing so; each new lesson adds
its `lesson` link to the entries it teaches.

### Interview questions

Each lesson has interview questions about its topic. They are stored once, in `content/interview.json`, and
shown on the Interview page and at the end of each lesson's Learn tab ([interview.md](./interview.md)).

### Notes on the order

- **Lesson 4 before sorting:** NULL, `IN`, `BETWEEN` and `LIKE` are the same idea as WHERE with a different
  test, so they follow it directly, and they are enough to unlock three more problems before any new clause.
- **Lesson 9, the order of execution:** it comes once a learner has met WHERE, GROUP BY and HAVING, so the
  order has something to join up. It teaches no new keyword and opens no new problem (it adds no glossary
  entry, which would fail the check that every entry is used by a problem). Its tasks are about prediction:
  "which clause ran first?" and "why does WHERE reject `COUNT(*)` while HAVING accepts it?", each checked by a
  query that fixes the mistake. The alias question is explained but not a task: SQLite, the engine here, accepts
  an alias in WHERE, while standard SQL and MySQL (which LeetCode runs) reject it. It ends by pointing at the canvas, which draws
  the same order for every query from then on.
- **Lessons 6 to 8 in three steps:** the aggregate functions first (one number for the whole table), then
  GROUP BY (one per group), then HAVING (filtering the groups). Learners who meet all three at once stall.
- **Lesson 9 is the bridge:** `CASE` inside `SUM` or `COUNT` (conditional aggregation) is the most common
  trick in the 50 problems, so it gets its own lesson.
- **Dates and text in the middle:** they are small, and they unlock problems from the aggregate and string
  sections, so they come before the subquery lessons rather than at the end.
- **Subqueries before CTEs:** a CTE is a named subquery, so the idea lands once it has been seen unnamed.
- **Window functions last,** split in two (ranking, then neighbours and totals), because they are the hardest
  idea in the track and the canvas shows window results but not their source rows
  ([visualizer.md](./visualizer.md#limitations)); the lessons should say so.
- **`DELETE` last:** it is one problem, and the only one that changes data.

### Making each lesson

1. Add `content/learn/NN-slug.json` (the format above) with its own tiny database, so a lesson never needs
   another lesson's tables. Use pets, books or orders, with the fewest rows that show the idea.
2. Teach one idea. If a section needs more than a sentence or two, the lesson is too big: split it.
3. Add the lesson's interview questions to `content/interview.json` ([interview.md](./interview.md)), and make
   a task of the one that needs a query.
4. Write each task so that a wrong first attempt is likely and the check explains why (extra columns, wrong
   rows). Include one task that fails on NULL or on a duplicate where the lesson's topic can.
5. Set `practice` to the problems in the table above, only those that need nothing taught later.
6. Add `lesson: "<slug>"` to the glossary entries the lesson teaches.
7. Run `npm run check`.

Adding a lesson in the middle renumbers the files after it (`NN` must run 1, 2, 3...) and every plan row
below it, so append where you can.

### Left for later

- **Recursive CTEs.** Lesson 16 does not teach them: whether the canvas can draw one has not been checked.
  The interview page has the question, with the caveat. Try it before promising a task.
- **Lesson 9's alias example is read-only.** SQLite accepts an alias in `WHERE`, so a task would pass when the
  point is that standard SQL rejects it. Revisit if the engine ever flags it.

### Sources

- [DataCamp: SQL roadmap](https://www.datacamp.com/blog/sql-roadmap): fundamentals, core queries,
  aggregation and joins, then advanced analytics.
- [Algomaster: SQL interview course roadmap](https://algomaster.io/learn/sql-interview/course-roadmap)
  and [Scaler: SQL syllabus](https://www.scaler.com/blog/sql-syllabus/): course outlines that put joins
  after basic filtering and leave window functions and CTEs for last.
- [DataCamp: SQL order of execution](https://www.datacamp.com/tutorial/sql-order-of-execution),
  [jOOQ: the true order of SQL operations](https://blog.jooq.org/a-beginners-guide-to-the-true-order-of-sql-operations/)
  and [Julia Evans: SQL queries don't start with SELECT](https://jvns.ca/blog/2019/10/03/sql-queries-don-t-start-with-select/):
  why the written order and the running order differ.
- [LeetCode: Top SQL 50 study plan](https://leetcode.com/studyplan/top-sql-50/): the problem order this site
  follows.
