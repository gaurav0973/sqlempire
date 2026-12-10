# Visualizer

Turns a query into a picture of every step, in SQL's logical order:

FROM / JOIN → WHERE → GROUP BY → HAVING → SELECT (with window functions) → DISTINCT → ORDER BY → LIMIT

plus subqueries and CTEs, UNION / UNION ALL / INTERSECT / EXCEPT (each part, then the stack, then the
dedupe), and DELETE (the rows removed, then what remains).

## How it works

1. **Parse.** `visualizer/clauses.ts` slices the SQL into clauses, keeping exact source ranges so the editor
   can highlight a clause. Compound queries are split into parts first.
2. **Derive.** `visualizer/compute.ts` builds a derived query for each stage and runs it on SQLite, so every
   intermediate table is SQLite's own output and can never disagree with the final result.
3. **Match.** Rows are matched between stages by value.
4. **Flow.** `visualizer/flow.ts` (`buildFlow`) turns the stages into a chain of cards: the input tables and
   one card per clause. Every row carries `from` references to the rows it came from, which the canvas draws
   as links. `resolveFlow` works out, for a given number of visible clauses, which rows are struck through
   and which verdict pills show, so a replay reveals the query one clause at a time.

A CTE or an inner query is drawn as a side card and does not become the table the next clause reads, so the
main chain keeps its row links. UNION parts run as stacked lanes that meet at the stacked result.

A query the visualizer cannot handle still runs; the result shows with a note that steps are unavailable.

## Limitations

- Window functions show their results (a running total, a rank) but not the rows each value came from.
- An inner query in FROM (for example Biggest Single Number) shows only its result, with no row links back.
- A CTE card has no row-by-row links back to the table it reads.
- A recursive CTE (`WITH RECURSIVE`) runs and is drawn as an ordinary CTE card holding its final rows. The
  canvas does not draw the repeating steps. Checked on a manager chain query.
- A correlated subquery (for example Product Price at a Given Date) is described in words, since it has no
  single result to draw.
- Wide chains (a UNION of several parts, or Students and Examinations) are small when fitted; full screen
  and the follow camera are the way to read them.
