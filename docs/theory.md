# Theory questions

The theory questions interviewers ask besides writing queries. They are live on the Theory page (`/theory`, the
third tab after Learn and Practice). They live in the database (table `theory_questions`) and are edited from
the admin dashboard, Questions tab; `content/theory.json` is the seed and a backup. The query questions are in
[interview.md](./interview.md). See [dashboard.md](./dashboard.md#questions-in-the-database).

## The page, the table and the seed file

- Questions sit under topics (`THEORY_TOPICS`), each opening to a short answer and, sometimes, an example.
- `content/theory.json`: an array in topic order, each with `id` (from 1), `topic` (a slug from `THEORY_TOPICS`
  in `content/schema.ts`), `question`, `answer` (up to 400 characters) and an optional `example`.
- The loader and `content/theory.test.ts` check that ids run in order, topics follow the topic list, every topic
  has a question, no question repeats, backticks are balanced and no em dashes appear.
- Theory has no canvas: SQLite cannot show isolation levels, locks or replicas, so the examples are only shown,
  not run. They are not linked to lessons.

## How to read the topics

- Topics run in the order a learner needs them: what a database is, then how tables are built, then how they
  are kept correct, then how they are kept fast, then how they scale. The order itself is `THEORY_TOPICS` in
  `content/schema.ts`; the questions and answers are in `content/theory.json`, and are not repeated here.
- Most sources are interview-prep sites, not standards. Where an official manual exists it is used, and where
  sources disagree the answer says so.
- Engine differences matter more here than in query questions. The site runs SQLite, which cannot show
  isolation levels, locks or replication, so these topics are read-only (no canvas).
- `DELETE` against `TRUNCATE` against `DROP` is answered once, on the Catches page ([interview.md](./interview.md)),
  where the engine caveat is recorded.

## Care notes per topic

- **Database basics:** DDL is auto-committed in most engines, but not in all. State the engine.
- **Keys:** sources use "composite key" and "compound key" differently, and some treat them as the same
  thing; the answer says so. A foreign key may point at any candidate key, not only the primary key.
- **Constraints and data types:** the `ON DELETE` options beyond `CASCADE` had no source in the search. Check a
  manual before writing them. `DEFAULT` is listed with the constraints but does not restrict values.
- **Relationships and design:** sources split on one-to-one. Some keep a second table, others say it hints the
  tables should merge.
- **Transactions and isolation** (from the PostgreSQL manual): the level table is the standard. PostgreSQL
  treats Read Uncommitted as Read Committed, and its Repeatable Read also blocks phantoms. MySQL's Repeatable
  Read avoids non-repeatable reads in snapshot reads. Say "in the standard" before giving the table.
- **Locking and deadlocks:** use an integer version for optimistic locking, since timestamps can collide.
- **Query performance:** no source covered `SELECT *`, so there is no answer for it. Name the engine; plan
  syntax differs.
- **Views, procedures and triggers:** the procedure and function rules are SQL Server and Oracle. MySQL and
  PostgreSQL differ in details.

## Gaps

- No source for a `SELECT *` question. Skip it, or find one.
- `ON DELETE` options other than `CASCADE`, and `CHECK` and `DEFAULT` detail, had thin coverage.
- Isolation behaviour differs by engine. Every answer needs "in the standard" or an engine name.
- Most sources are prep sites. Verify before shipping: [PostgreSQL isolation](https://www.postgresql.org/docs/current/transaction-iso.html)
  and [index-only scans](https://www.postgresql.org/docs/18/indexes-index-only-scans.html) are the authoritative
  ones used.

## Sources

- Basics: [Coddy DBMS basics](https://coddy.tech/interview-questions/dbms/basics), [Simplilearn](https://simplilearn.com/top-sql-interview-questions-and-answers-article), [IBM on SQL vs NoSQL](https://www.ibm.com/blog/sql-vs-nosql/)
- Keys: [Coddy keys and constraints](https://coddy.tech/interview-questions/dbms/keys-constraints), [DZone on keys](https://dzone.com/articles/database-keys-a-comprehensive-guide), [TechTarget on 8 key types](https://www.techtarget.com/news/DBMS-keys-8-types-of-keys-defined/843662/)
- Constraints: [Baeldung](https://www.baeldung.com/sql/constraints), [DataCamp](https://www.datacamp.com/tutorial/integrity-constraints-sql), [DataCamp on ON DELETE CASCADE](https://www.datacamp.com/tutorial/sql-on-delete-cascade)
- Design: [Coddy ER model](https://coddy.tech/interview-questions/dbms/er-model), [AlgoMaster](https://algomaster.io/learn/sql-interview/entity-relationship-modeling), [Red Gate](https://www.red-gate.com/blog/database-modeling-interview-questions/)
- Normalisation: [Coddy](https://coddy.tech/interview-questions/dbms/normalization), [AlgoMaster](https://algomaster.io/learn/sql-interview/normalization), [DataCamp](https://www.datacamp.com/tutorial/normalization-in-sql)
- Views and code: [Devart](https://www.devart.com/blog/sql-views-and-materialized-views.html), [Databasestar](https://www.databasestar.com/sql-interview-questions/), [LeetCode discuss](https://leetcode.com/discuss/general-discussion/1925645/sql-interview-questions/)
- Transactions: [PostgreSQL manual](https://www.postgresql.org/docs/current/transaction-iso.html), [Wikipedia on isolation](https://en.wikipedia.org/wiki/Isolation_(database_systems)), [AlgoMaster on ACID](https://blog.algomaster.io/p/what-are-acid-transactions-in-databases)
- Locks: [MySQL on deadlocks](https://dev.mysql.com/doc/refman/9.3/en/innodb-deadlocks.html), [Vlad Mihalcea](https://vladmihalcea.com/database-deadlock), [optimistic vs pessimistic](https://vladmihalcea.com/optimistic-vs-pessimistic-locking)
- Indexes: [Coddy indexing](https://coddy.tech/interview-questions/dbms/indexing), [Baeldung](https://www.baeldung.com/sql/index-clustered-vs-non-clustered), [PostgreSQL index-only scans](https://www.postgresql.org/docs/18/indexes-index-only-scans.html), [SolarWinds left prefix rule](https://www.solarwinds.com/blog/the-left-prefix-index-rule), [Wikipedia on sargable](https://en.wikipedia.org/wiki/Sargable)
- Performance: [DbVisualizer](https://www.dbvis.com/thetable/top-sql-performance-tuning-interview-questions-and-answers/), [PracHub](https://prachub.com/resources/sql-query-optimization-interview-questions-explain-plans-joins-and-indexes)
- Scaling: [DataCamp on sharding](https://datacamp.com/blog/database-sharding), [Stanford CS145](https://cs145.stanford.edu/Module5-Distributed/sharding-replication.html), [IBM on CAP](https://www.ibm.com/think/topics/cap-theorem), [Kleppmann's critique](https://www.cl.cam.ac.uk/research/dtg/www/files/publications/public/mk428/cap-critique.pdf)
- Analytics: [DataCamp OLTP vs OLAP](https://www.datacamp.com/blog/oltp-vs-olap), [Red Gate](https://www.red-gate.com/blog/differences-olap-oltp/)
- Security: [OWASP SQL injection prevention](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html), [OWASP query parameterization](https://cheatsheetseries.owasp.org/cheatsheets/Query_Parameterization_Cheat_Sheet.html)
