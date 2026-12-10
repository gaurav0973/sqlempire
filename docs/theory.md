# Theory questions

The theory questions interviewers ask besides writing queries. They are live on the Theory page (`/theory`, the
fourth tab after Learn, Practice and Interview) and stored once in `content/theory.json`. The query questions
are in [interview.md](./interview.md).

## The page and the file

- Questions sit under 13 topics, in the order below, each opening to a short answer and, sometimes, an example.
  A row of topic links jumps to a group.
- `content/theory.json`: an array in topic order, each with `id` (from 1), `topic` (a slug from `THEORY_TOPICS`
  in `content/schema.ts`), `question`, `answer` (up to 400 characters) and an optional `example`.
- The loader and `content/theory.test.ts` check that ids run in order, topics follow the topic list, every topic
  has a question, no question repeats, backticks are balanced and no em dashes appear.
- Theory has no canvas: SQLite cannot show isolation levels, locks or replicas, so the examples are only shown,
  not run. They are not linked to lessons.

## The research

The sections below are the research the file was built from.

## How to read this

- Topics run in the order a learner needs them: what a database is, then how tables are built, then how they
  are kept correct, then how they are kept fast, then how they scale.
- Each topic lists the questions, the short answer the sources agree on, and what to be careful about.
- Most sources are interview-prep sites, not standards. Where an official manual exists it is used, and where
  sources disagree the answer says so.
- Engine differences matter more here than in query questions. The site runs SQLite, which cannot show
  isolation levels, locks or replication. These topics would be read-only (no canvas).

## The order

### 1. Database basics

| Question | Short answer |
| --- | --- |
| DBMS vs RDBMS? | Every RDBMS is a DBMS, but not every DBMS is relational. A relational one stores data in tables with keys between them. |
| SQL vs NoSQL? | A trade-off, not a winner. SQL suits structured data, joins and transactions. NoSQL suits flexible shapes or horizontal scale. Many systems use both. |
| DDL, DML, DCL, TCL? | DDL changes structure (`CREATE`, `ALTER`, `DROP`, `TRUNCATE`). DML changes data (`INSERT`, `UPDATE`, `DELETE`; `SELECT` is sometimes called DQL). DCL sets permissions (`GRANT`, `REVOKE`). TCL controls transactions (`COMMIT`, `ROLLBACK`, `SAVEPOINT`). |
| `DELETE` vs `TRUNCATE` vs `DROP`? | `DELETE` removes chosen rows. `TRUNCATE` empties the table, keeping its structure. `DROP` removes the table. Whether `TRUNCATE` can be rolled back depends on the engine. |

Care: DDL is auto-committed in most engines, but not in all. State the engine.

### 2. Keys and constraints

| Question | Short answer |
| --- | --- |
| Super, candidate, primary, alternate key? | A super key is any unique set of columns. A candidate key is a minimal one. The primary key is the candidate chosen to identify rows. The rest are alternate keys. |
| Primary key vs unique key? | A primary key rejects `NULL` and a table has one. `UNIQUE` can appear many times and allows `NULL` (several of them in MySQL and PostgreSQL). |
| Composite key and compound key? | A composite key has two or more columns. A compound key is a composite where each column is itself a foreign key, as in an enrolment table. |
| Natural vs surrogate key? | A surrogate is a generated id with no meaning. Common advice: use it as the primary key and keep the natural key (email, ISBN) as `UNIQUE`. A national id is a poor primary key because it spreads into every foreign key, log and URL. |
| What must a foreign key point at? | A candidate key (a primary or unique column), not only the primary key. |
| What constraints exist? | `NOT NULL`, `UNIQUE`, `PRIMARY KEY`, `FOREIGN KEY`, `CHECK` are the five the standard defines. `DEFAULT` is listed alongside them but does not restrict values. Constraints can be added later with `ALTER TABLE`. |
| What does `ON DELETE CASCADE` do? | Deleting a parent row deletes the child rows that reference it. Compare with `RESTRICT` (refuse) and `SET NULL`. |
| `CHAR` vs `VARCHAR`? | `CHAR(n)` is fixed length and pads with spaces. `VARCHAR(n)` stores only what is given, up to n. SQLite does not enforce the length; the others reject too-long values. |

Care: the `ON DELETE` options beyond `CASCADE` had no source in the search. Check a manual before writing them.

### 3. Relationships and design

| Question | Short answer |
| --- | --- |
| One-to-one, one-to-many, many-to-many? | Put the foreign key on the "many" side. A one-to-one is a foreign key with `UNIQUE`. Many-to-many needs a junction table. |
| What is a junction table? | A table of two foreign keys (usually the composite primary key), plus any facts about the link, such as an enrolment date. |
| Why not one `track_id` on playlists? | It allows one track per playlist. Many-to-many cannot be a single column. |
| What is an ER diagram? | A picture of entities, their attributes and the relationships with cardinality. |

Care: sources split on one-to-one. Some keep a second table, others say it hints the tables should merge.

### 4. Normalisation

| Question | Short answer |
| --- | --- |
| Why normalise? | To remove redundancy and the update, insert and delete anomalies it causes. |
| 1NF, 2NF, 3NF, BCNF? | 1NF: no repeating values in a cell. 2NF: no dependence on part of a key. 3NF: no dependence on a non-key column. BCNF: every determinant is a candidate key. |
| Spot the violation in this table | The usual interview form: given a bad table, name the form it breaks and fix it. Teach by worked example. |
| What is denormalisation, and when? | Copying facts on purpose to cut joins, when reads matter more than writes. It costs storage and makes updates harder. Mention it whenever normalisation comes up. |

### 5. Reusable code in the database

| Question | Short answer |
| --- | --- |
| View vs materialized view? | A view stores no data and recomputes on each query. A materialized view stores the result, is faster to read, and must be refreshed. SQLite has no materialized views. |
| Stored procedure vs function? | Procedures can take input and output parameters and run DML and transactions. Functions return a value and can be used inside `SELECT`. This is SQL Server and Oracle behaviour, so state the engine. |
| What is a trigger? | Code that runs on its own when a row is inserted, updated or deleted. A procedure is called by hand. |
| Temporary table vs variable? | A temp table holds intermediate results, usually per session, and many queries can use it. A variable holds one value or a small set in memory. |

### 6. Transactions and ACID

| Question | Short answer |
| --- | --- |
| What is a transaction? | A group of statements that succeed or fail together. |
| What is ACID? | Atomicity (all or nothing), consistency (rules hold before and after), isolation (concurrent work does not interfere), durability (committed work survives a crash). |
| `COMMIT`, `ROLLBACK`, `SAVEPOINT`? | Keep the changes, undo them, or mark a point to roll back to. |
| Dirty, non-repeatable and phantom read? | Dirty: reading uncommitted data. Non-repeatable: the same row changes between two reads. Phantom: the same query returns a different set of rows. |
| Which level stops which? | Read Uncommitted: none. Read Committed: stops dirty reads. Repeatable Read: also non-repeatable reads. Serializable: all three. |
| Defaults? | PostgreSQL: Read Committed. MySQL InnoDB: Repeatable Read. |

Care (from the PostgreSQL manual): the table above is the standard. PostgreSQL treats Read Uncommitted as Read
Committed, and its Repeatable Read also blocks phantoms. MySQL's Repeatable Read avoids non-repeatable reads in
snapshot reads. Say "in the standard" before giving the table.

### 7. Locking and deadlocks

| Question | Short answer |
| --- | --- |
| What is a deadlock? | Two transactions each wait for a lock the other holds. The engine picks a victim and rolls it back, and the app retries. |
| How do you prevent one? | Take locks in the same order everywhere, keep transactions short, retry with a limit and backoff. An index can help. |
| Blocking vs deadlock? | Blocking ends when the lock is released. A deadlock never ends without the engine stepping in. |
| Optimistic vs pessimistic locking? | Optimistic: no lock, a version column checked at update, losers retry. Best when conflicts are rare. Pessimistic: `SELECT ... FOR UPDATE`, writers queue. Best when conflicts are likely and the transaction is short. Use an integer version, since timestamps can collide. |

### 8. Indexes

| Question | Short answer |
| --- | --- |
| What is an index, and the cost? | A sorted structure (usually a B-tree, in practice a B+ tree) that speeds reads and slows writes and uses space. |
| Clustered vs non-clustered? | A clustered index is the table stored in index order, so there is one. Non-clustered ones are separate, and a table can have many. InnoDB always clusters on the primary key. SQL Server lets you choose. PostgreSQL tables are heaps, so every index is non-clustered. |
| Composite index and the leftmost rule? | An index on (a, b, c) helps filters on a, on a and b, and on a, b, c, up to the first range condition. A filter on b alone generally does not use it. |
| What is a covering index? | One that holds every column the query needs, so the engine answers from the index without reading the table (an index-only scan). PostgreSQL 11+ has `INCLUDE` for extra columns. It costs size and write overhead. |
| Why is my index ignored? | A function on the column (`YEAR(d)`, `LOWER(x)`), a type mismatch, a gap in a composite's leading columns, or low selectivity. An expression index can fix the function case where the engine has them. |

### 9. Query performance

| Question | Short answer |
| --- | --- |
| How do you debug a slow query? | Baseline it, read the plan (`EXPLAIN`, `EXPLAIN ANALYZE`), compare estimated and actual rows, find scans and bad joins, change one thing, measure again. |
| What is sargable? | A filter the engine can answer with an index. Keep the bare column on one side. |
| Red flags in a plan? | Full scans on big tables, huge row counts, expensive joins. |

Care: no source covered `SELECT *`, so there is no answer for it yet. Name the engine; plan syntax differs.

### 10. Scaling and distribution

| Question | Short answer |
| --- | --- |
| Partitioning vs sharding vs replication? | Partitioning splits a table inside one database. Sharding spreads the pieces over separate databases, for capacity. Replication copies data, for read scale and survival of a failure. They are combined in big systems. |
| Vertical vs horizontal scaling? | Bigger machine, or more machines. Do not confuse them with vertical and horizontal partitioning. |
| What do replicas not do? | They do not add write capacity or hold more data. |
| Costs of sharding? | Cross-shard queries, rebalancing, hotspots. Shard keys are range, hash or geographic. Do not shard early. |
| CAP theorem? | In a network partition a system gives up consistency or availability, not both. Partition tolerance is a given in a distributed system. When there is no partition it can have both. Vendor labels (MongoDB as CP) vary, and PACELC adds the latency trade-off. |

### 11. Analytics and other models

| Question | Short answer |
| --- | --- |
| OLTP vs OLAP? | OLTP: many small transactions on normalised tables. OLAP: complex aggregations over data copied from OLTP systems, in a warehouse. |
| Star vs snowflake schema? | A star has one fact table (measurable events) ringed by dimension tables (context), denormalised. A snowflake normalises the dimensions, with less redundancy and more joins. Stars are simpler for analysts. |
| NoSQL types? | Document, key-value, wide-column, graph. |
| ACID vs BASE? | BASE accepts temporary inconsistency and eventual consistency for scale. |

### 12. Security

| Question | Short answer |
| --- | --- |
| What is SQL injection, and the defence? | Input that changes the query. The main defence is parameterised queries. Stored procedures count only if built safely, since dynamic SQL inside one can still be injected. Names of tables, columns and sort direction cannot be bound, so validate them against an allow-list. Layer it with least privilege. Escaping input is discouraged. |

## Gaps

- No source for a `SELECT *` question. Skip it, or find one.
- `ON DELETE` options other than `CASCADE`, and `CHECK` and `DEFAULT` detail, had thin coverage.
- `SELECT *` has no question, for that reason.
- Isolation behaviour differs by engine. Every answer needs "in the standard" or an engine name.
- Stored procedure and function rules are SQL Server and Oracle. MySQL and PostgreSQL differ in details.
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
