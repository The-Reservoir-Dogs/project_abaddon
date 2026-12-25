# SQL Curriculum

Four modules, one per floor, take learners from reading a database to solving a problem on their own. Each module builds on the one before it. Modules follow the [story drafts](../story/README.md).

In the third-person game, keep each SQL objective independent of the view. Use the room around the player to confirm matching labels and show committed changes to props or routes, without requiring precise camera control.

## Progress

| Module | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| Weight | 16% | 24% | 28% | 32% |
| Cumulative progress | 16% | 40% | 68% | 100% |

```text
32 |                   ███
28 |             ███   ███
24 |       ███   ███   ███
16 | ███   ███   ███   ███
   +--M0----M1----M2----M3--
```

---

## Module 0 — Reading Data (16%)

**Objective:** Read a database and find one record.

**Main concepts:** Inspecting a database, `SELECT`, `WHERE`.

| Sub-concept | % |
|---|---:|
| 0.1 Inspecting a database: tables and columns | 4 |
| 0.2 `SELECT *` and `FROM` | 4 |
| 0.3 Choosing columns and `WHERE =` | 4 |
| 0.4 Reading a new table independently | 4 |

**Expected outcomes:** List a database's tables and columns, read a table, and find one row by an exact value.

## Module 1 — Filtering and Changing Data (24%)

**Objective:** Filter records precisely, then change data safely.

**Main concepts:** Conditions, `DISTINCT`, `UPDATE`, `INSERT`, `DELETE`.

| Sub-concept | % |
|---|---:|
| 1.1 Inspecting named data areas and listing tables on the current floor | 4 |
| 1.2 Comparisons, `IN` and `OR` | 5 |
| 1.3 `DISTINCT` | 4 |
| 1.4 `UPDATE … SET … WHERE` | 4 |
| 1.5 `INSERT` and `DELETE … WHERE` | 7 |

**Expected outcomes:** Return only the rows that match a condition, find the distinct values in a column, and add, change or remove exactly the intended rows.

## Module 2 — Joining Tables (28%)

**Objective:** Combine related tables to answer one question.

**Main concepts:** Keys, `INNER JOIN`, `RIGHT JOIN`, `FULL JOIN`.

| Sub-concept | % |
|---|---:|
| 2.1 Primary keys and foreign keys | 4 |
| 2.2 `INNER JOIN` with `WHERE` | 7 |
| 2.3 Updating rows found through a join | 5 |
| 2.4 `RIGHT JOIN` and `IS NULL` | 7 |
| 2.5 `FULL JOIN` to check that nothing is missing | 5 |

**Expected outcomes:** Join two tables on a shared key, find rows with no match on one side, and confirm the result covers every row.

## Module 3 — Applied SQL (32%)

**Objective:** Solve a multi-step problem independently using everything from Modules 0–2.

**Main concepts:** Bulk changes, roles and permissions, joins and inserts without templates.

| Sub-concept | % |
|---|---:|
| 3.1 Updating many rows with one condition | 5 |
| 3.2 Resetting state safely | 5 |
| 3.3 Roles and `permission denied` | 6 |
| 3.4 Joining tables to find a target record | 8 |
| 3.5 Inserting a new record built from earlier results | 8 |

**Expected outcomes:** Plan and write a sequence of queries without templates, explain a permission error, and verify the final result.

---

## Out of scope

`ORDER BY`, `LIMIT`, `BETWEEN`, `LIKE`, aggregates and `GROUP BY`, `LEFT JOIN`, self joins, subqueries, `CASE`, explicit transactions, `GRANT`/`REVOKE` and `CREATE`/`ALTER`.
