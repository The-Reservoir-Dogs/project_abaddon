# SQL Curriculum

Six modules take a learner from reading data to solving problems on their own. Each module builds on the one before it.

## Progress

| Module | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| Weight | 10 | 14 | 16 | 18 | 20 | 22 |
| Progress | 0→10 | 10→24 | 24→40 | 40→58 | 58→78 | 78→100 |

```text
22 |                               ███
20 |                         ███   ███
18 |                   ███   ███   ███
16 |             ███   ███   ███   ███
14 |       ███   ███   ███   ███   ███
10 | ███   ███   ███   ███   ███   ███
   +--M1----M2----M3----M4----M5----M6--
```

---

## Module 1 — Reading Data (10%)

**Objective:** Read data from a single table.

**Main concepts:** `SELECT`, filtering with `WHERE`, sorting.

| Sub-concept | % |
|---|---|
| 1.1 `SELECT *` and `FROM` | 2 |
| 1.2 Choosing columns and `AS` | 2 |
| 1.3 `WHERE` with `=` | 3 |
| 1.4 `ORDER BY` and `LIMIT` | 3 |

**Expected outcomes:** Write a query that returns the right columns, finds a single row and sorts the results.

## Module 2 — Filtering and Summarising Data (14%)

**Objective:** Filter with several conditions and summarise data.

**Main concepts:** Conditions, `NULL`, aggregate functions, grouping.

| Sub-concept | % |
|---|---|
| 2.1 Comparisons, `AND` and `OR` | 2 |
| 2.2 `IN` and `BETWEEN` | 2 |
| 2.3 `LIKE` and `IS NULL` | 3 |
| 2.4 `COUNT` and `DISTINCT` | 3 |
| 2.5 `GROUP BY` with `SUM`, `AVG`, `MIN`, `MAX` | 4 |

`HAVING` is optional practice once `GROUP BY` is understood.

**Expected outcomes:** Find the rows that match combined conditions, handle missing values correctly, and calculate totals and averages per group.

## Module 3 — Changing Data (16%)

**Objective:** Add, change and remove rows safely.

**Main concepts:** `UPDATE`, `INSERT`, `DELETE`, safe changes.

| Sub-concept | % |
|---|---|
| 3.1 Preview the rows before changing them | 3 |
| 3.2 `UPDATE … SET … WHERE` | 4 |
| 3.3 `INSERT INTO … VALUES` | 3 |
| 3.4 `DELETE … WHERE` | 3 |
| 3.5 What happens without `WHERE` | 3 |

**Expected outcomes:** Change exactly the intended rows, then check the result.

## Module 4 — Data Rules and Bulk Changes (18%)

**Objective:** Change many rows at once while keeping the data valid.

**Main concepts:** Bulk changes, constraints, atomic statements.

| Sub-concept | % |
|---|---|
| 4.1 Updating many rows with one condition | 3 |
| 4.2 `SET col = col - n` and inserting several rows at once | 4 |
| 4.3 `PRIMARY KEY` and `NOT NULL` | 3 |
| 4.4 `CHECK` and `FOREIGN KEY` | 3 |
| 4.5 All or nothing: a failed statement changes no rows | 5 |

**Expected outcomes:** Make bulk changes that can be undone exactly, read constraint errors, and fix the query that caused them.

## Module 5 — Joining Tables (20%)

**Objective:** Combine data from related tables.

**Main concepts:** Keys, `INNER JOIN`, `LEFT JOIN`, joining more than two tables.

| Sub-concept | % |
|---|---|
| 5.1 Primary keys and foreign keys | 3 |
| 5.2 `INNER JOIN … ON` and table aliases | 4 |
| 5.3 Joins with `WHERE` and `ORDER BY` | 4 |
| 5.4 `LEFT JOIN` and finding missing matches | 4 |
| 5.5 Three-table joins and joins with `GROUP BY` | 5 |

**Expected outcomes:** Answer a question that needs two or three tables, and find rows with no match.

## Module 6 — Applied SQL (22%)

**Objective:** Solve a multi-step problem independently using everything from Modules 1–5.

**Main concepts:** Combining earlier skills; roles and permissions.

| Sub-concept | % |
|---|---|
| 6.1 Investigate: filter, sort and summarise | 4 |
| 6.2 Relate: join the relevant tables | 4 |
| 6.3 Act: make safe, valid changes | 4 |
| 6.4 Access: roles and `permission denied` | 4 |
| 6.5 Solve: combine every step and verify the result | 6 |

**Expected outcomes:** Plan and write a sequence of queries without templates, explain errors in their own words, and verify the final result.

---

## Out of scope

Self joins, subqueries, `CASE`, `RETURNING`, explicit transactions, `GRANT`/`REVOKE`, `CREATE`/`ALTER` and window functions.
