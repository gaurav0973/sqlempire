# Learn

Short lessons that teach one idea at a time on a tiny sample database, 19 of them from SELECT to window functions, on
the same canvas and editor as a problem ([workspace.md](./workspace.md)).

## A lesson page

The left panel has two tabs:

- **Learn:** a few short sections, each a sentence or two with an optional example.
- **Try it:** small tasks, picked in any order. Check runs the query against the active task's own solution;
  a hint opens on request. When every task passes, the panel offers the lesson's practice problems and the
  next lesson.

The editor's check action is "Check task N" instead of a problem's Submit. Most lessons end with an
"Interview" section: the question interviewers ask about the topic, answered in a sentence or two.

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

### Interview questions for each lesson

Each lesson ends with one or two of the questions interviewers ask about its topic, so a learner leaves with
the answer ready, not just the syntax. They were picked from public interview-question lists (sources at the
end) and then checked three ways:

- **Each question appears once.** If two topics could host a question, it sits in the later one, where the
  learner has all the pieces. The 50 problems are not repeated either: a question here is a different task
  from the practice problems the lesson links to.
- **Each is runnable here.** The engine is SQLite, so every task below was checked against it. Where SQLite
  differs from MySQL (which LeetCode uses), the lesson says so instead of letting a learner believe the wrong
  thing.
- **Each is tagged** as a concept (explain it), a query (write it) or a trap (spot the bug). A question marked
  _ours_ has no direct source: it is standard SQL behaviour that the research did not cover.

| #   | Lesson               | Question                                                                                                                                               | Kind    |
| --- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| 1   | `select`             | What does `AS` do, and does the alias change the table? (It names a column or table for this query only.)                                              | concept |
| 1   | `select`             | Show each product with its price plus 10 percent as `price_with_tax`. _ours_                                                                           | query   |
| 2   | `where`              | What does `a OR b AND c` mean? (AND binds tighter than OR, so add parentheses.) Rewrite a query whose OR needed them.                                  | trap    |
| 2   | `where`              | Why does `WHERE col <> 5` silently leave out rows where `col` is empty? _ours_ (three-valued logic is taught in lesson 4)                              | trap    |
| 3   | `join`               | What is the difference between `JOIN` and `LEFT JOIN`, and what do the empty columns of an unmatched row hold?                                         | concept |
| 3   | `join`               | What links two tables, and what are a primary key and a foreign key?                                                                                   | concept |
| 3   | `join`               | A `LEFT JOIN` returns fewer rows after you add a `WHERE` test on the right-hand table. Why, and where should the test go?                              | trap    |
| 4   | `filtering`          | Why does `WHERE col = NULL` return nothing, and what do you write instead?                                                                             | trap    |
| 4   | `filtering`          | Rewrite a `BETWEEN` as two comparisons. Are the ends included?                                                                                         | concept |
| 4   | `filtering`          | Find the customers who have never placed an order. (`LEFT JOIN`, then keep the rows with no match.)                                                    | query   |
| 4   | `filtering`          | Find names that start with A, and names that contain an A. What does `%` stand for?                                                                    | query   |
| 5   | `sorting`            | Does `DISTINCT` look at the first column or the whole row?                                                                                             | concept |
| 5   | `sorting`            | Where do empty values land with `ORDER BY`? (SQLite puts them first when ascending, last when descending; other engines differ.)                       | concept |
| 5   | `sorting`            | Return the Nth highest salary. Why does it need `DISTINCT`, and what comes back when there are fewer than N values? (`ORDER BY` plus `LIMIT 1 OFFSET`) | query   |
| 5   | `sorting`            | What does `LIMIT` return without an `ORDER BY`? (Any rows, in no promised order.) _ours_                                                               | trap    |
| 6   | `aggregates`         | What is the difference between `COUNT(*)`, `COUNT(col)` and `COUNT(DISTINCT col)`?                                                                     | concept |
| 6   | `aggregates`         | What does `AVG` do with empty values? (Skips them, so it can differ from the sum divided by the row count.) _ours_                                     | trap    |
| 6   | `aggregates`         | Why does `7 / 2` give 3, and how do you get 3.5? (SQLite truncates integers; the glossary has `integer division`.)                                     | trap    |
| 7   | `group-by`           | Why must every column in `SELECT` be in `GROUP BY` or inside an aggregate? (SQLite lets a bare column through and picks any row; MySQL 8 rejects it.)  | concept |
| 7   | `group-by`           | When do `DISTINCT` and `GROUP BY` give the same result, and when do you need `GROUP BY`?                                                               | concept |
| 7   | `group-by`           | Count the employees in each department.                                                                                                                | query   |
| 8   | `having`             | What is the difference between `WHERE` and `HAVING`? Why does `WHERE COUNT(*) > 1` fail? (SQLite: "misuse of aggregate".)                              | concept |
| 8   | `having`             | Find the duplicate values in a column. (`GROUP BY`, then `HAVING COUNT(*) > 1`.)                                                                       | query   |
| 8   | `having`             | A `HAVING` test that does not use an aggregate (a plain row test) belongs in `WHERE`. Why is that faster?                                              | concept |
| 9   | `order-of-execution` | In which order do the clauses run, and why is that not the order you write them in?                                                                    | concept |
| 9   | `order-of-execution` | Why can `ORDER BY` use a column alias when `WHERE` cannot? (Standard SQL and MySQL: `SELECT` has not run when `WHERE` does. SQLite is lenient and accepts it, so the lesson shows this as a read-only example, not a task.) | trap    |
| 10  | `case`               | Count the paid and the unpaid orders in one query. (`SUM(CASE WHEN ...)`, the "pivot" trick.)                                                          | query   |
| 10  | `case`               | A `LEFT JOIN` plus `SUM` gives empty instead of 0 for a customer with no orders. How do you fix it? (`COALESCE`.)                                      | trap    |
| 10  | `case`               | Label orders small, medium or large by amount, and explain what happens to a value that fits no branch. (It becomes empty.) _ours_                     | query   |
| 11  | `joins-more`         | List each employee with their manager's name. Why does an `INNER JOIN` lose the CEO?                                                                   | query   |
| 11  | `joins-more`         | Find the employees who earn more than their manager.                                                                                                   | query   |
| 11  | `joins-more`         | What does a `CROSS JOIN` return, and how many rows does it give for tables of 100 and 50 rows?                                                         | concept |
| 12  | `dates`              | Count the users who were active in the last 30 days. What exactly is the window, and does it include today?                                            | query   |
| 12  | `dates`              | Why does date code differ between MySQL, Postgres and SQL Server, and what do you use here? (`strftime`, `DATE` arithmetic.)                           | concept |
| 13  | `strings`            | Pull the domain out of an email address. (`SUBSTR` from just after the `@`.)                                                                           | query   |
| 13  | `strings`            | What does joining a text value and an empty one with `\|\|` return? (Empty, so guard with `COALESCE`.)                                                 | trap    |
| 13  | `strings`            | What is `GROUP_CONCAT` called in other engines? (`STRING_AGG`.) List each customer's products on one line.                                             | query   |
| 14  | `subqueries`         | Why can `NOT IN (subquery)` return no rows at all? (One empty value in the list makes every answer unknown.) What do you use instead? (`NOT EXISTS`.)  | trap    |
| 14  | `subqueries`         | Find the employees who earn more than the average of their own department. Why is the subquery "correlated"?                                           | query   |
| 14  | `subqueries`         | Find the employees who earn more than the company average. (A scalar subquery runs once.)                                                              | query   |
| 14  | `subqueries`         | When do you pick `EXISTS` over `IN`?                                                                                                                   | concept |
| 15  | `union`              | What is the difference between `UNION` and `UNION ALL`? Which is faster, and why?                                                                      | concept |
| 15  | `union`              | What must two queries share to be stacked? (Same number of columns, compatible types.) Combine the emails of two tables.                               | query   |
| 15  | `union`              | What do `INTERSECT` and `EXCEPT` do, and which of them answers "in A but not in B"?                                                                    | concept |
| 16  | `cte`                | When do you choose a CTE over a subquery? (Readability and reuse; do not promise speed, engines differ.)                                               | concept |
| 16  | `cte`                | Walk a hierarchy of employees and managers. (A recursive CTE: a starting query plus a step that joins back, joined by `UNION ALL`.)                    | query   |
| 16  | `cte`                | Of the users who signed up in January, how many came back in February? (A cohort in a CTE; say how you define "came back".)                            | query   |
| 17  | `windows`            | What is the difference between `ROW_NUMBER`, `RANK` and `DENSE_RANK`? Show it on the scores 100, 90, 90, 80.                                           | concept |
| 17  | `windows`            | Return the top 2 products in each category. (Rank inside a CTE, then filter in the outer query.)                                                       | query   |
| 17  | `windows`            | Return the latest order of each customer. (`ROW_NUMBER` newest first, keep row 1.)                                                                     | query   |
| 17  | `windows`            | Rank customers by total spend so that equal spenders share a rank.                                                                                     | query   |
| 18  | `windows-2`          | Add a running total of sales by date. (`SUM(...) OVER (ORDER BY ...)`.)                                                                                | query   |
| 18  | `windows-2`          | Compute the month-over-month growth in percent. (`LAG` for last month, `NULLIF` to avoid dividing by zero.)                                            | query   |
| 18  | `windows-2`          | Find the longest run of consecutive login days. (The "gaps and islands" idea.)                                                                         | query   |
| 19  | `delete`             | What is the difference between `DELETE`, `TRUNCATE` and `DROP`? Which can be undone, and does that depend on the engine? (SQLite has no `TRUNCATE`.)   | concept |
| 19  | `delete`             | Delete the duplicate rows but keep one of each. (Keep the smallest id, or number the rows and delete from 2.)                                          | query   |
| 19  | `delete`             | How do you check what a `DELETE` will remove before you run it? (Run the same `WHERE` as a `SELECT` first.) _ours_                                     | trap    |

How the questions become part of a lesson:

- The **concept** questions are the short answers in the lesson's last "Interview" section, a sentence each.
- The **query** and **trap** questions become the lesson's final task, checked like any other task, with the
  trap's wrong answer given as the starter query. A lesson with three or four questions turns the two most
  useful into tasks and keeps the rest as concept lines.
- A question that needs something not taught yet stays out of the lesson. That is why the anti-join
  (customers who never ordered) waits for lesson 4, which teaches `IS NULL`.

#### What the research did not settle

- **Lesson 1 and `SELECT *`:** the searches found no source on whether to discourage `SELECT *`, so there is
  no question about it. Add one only with a source.
- **Dialect claims:** whether `TRUNCATE` can be rolled back differs by engine, and the sources disagree on
  some versions. The lesson should say "depends on the engine" and not give a single answer.
- **Speed claims** (CTE against subquery, `UNION` against `UNION ALL`): they depend on the engine, and the
  browser engine here cannot show them, so the lessons state the rule and avoid a benchmark.
- **Gaps and islands** and **cohorts** are the heaviest questions: if a lesson runs long, they become
  stretch tasks, not core ones.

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
3. Finish with the lesson's interview questions from the table above (concept lines, plus one task).
4. Write each task so that a wrong first attempt is likely and the check explains why (extra columns, wrong
   rows). Include one task that fails on NULL or on a duplicate where the lesson's topic can.
5. Set `practice` to the problems in the table above, only those that need nothing taught later.
6. Add `lesson: "<slug>"` to the glossary entries the lesson teaches.
7. Run `npm run check`.

Adding a lesson in the middle renumbers the files after it (`NN` must run 1, 2, 3...) and every plan row
below it, so append where you can.

### Left for later

- **Interview questions for lessons 1 to 3.** They were built before this plan, so the alias question, the
  primary and foreign key question and the LEFT JOIN `WHERE` trap from the table have no lines yet (the
  AND/OR precedence note is already in lesson 2). Add them as a last section in each.
- **Recursive CTEs.** Lesson 16 does not cover them: whether the canvas can draw one has not been checked.
  Try it before promising a task.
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
- Interview questions: [Toptal: SQL interview questions](https://www.toptal.com/developers/sql/interview-questions),
  [DataCamp: top SQL interview questions](https://www.datacamp.com/blog/top-sql-interview-questions-and-answers-for-beginners-and-intermediate-practitioners),
  [DataCamp: SQL joins interview questions](https://www.datacamp.com/blog/top-sql-joins-interview-questions),
  [LearnSQL: GROUP BY interview questions](https://learnsql.com/blog/group-by-sql-interview-questions/),
  [LearnSQL: window functions interview questions](https://learnsql.com/blog/sql-window-functions-interview-questions/),
  [Coddy: subqueries and CTEs](https://coddy.tech/interview-questions/sql/subqueries-ctes),
  [Exponent: GROUP BY and HAVING](https://www.tryexponent.com/courses/sql-interviews/sql-group-by-having),
  [PracHub: the `NOT IN` NULL trap](https://prachub.com/resources/sql-in),
  [modern-sql: three-valued logic](https://modern-sql.com/concept/three-valued-logic),
  [MySQL manual: aliases in WHERE](https://dev.mysql.com/doc/en/problems-with-alias.html) and
  [AlgoMaster: Nth highest value](https://algomaster.io/learn/sql-interview/nth-highest-value).
