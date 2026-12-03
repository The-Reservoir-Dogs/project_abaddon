# SQL Curriculum

Seven modules take learners from reading data to solving problems independently.

## Progress

| Module | 0 | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Weight | 10% | 14% | 16% | 18% | 20% | 4% | 18% |
| Cumulative progress | 10% | 24% | 40% | 58% | 78% | 82% | 100% |

```text
Cumulative progress (each block = 2%)
Start  0%
M0    █████ 10%
M1    ████████████ 24%
M2    ████████████████████ 40%
M3    █████████████████████████████ 58%
M4    ███████████████████████████████████████ 78%
M5    █████████████████████████████████████████ 82%
M6    ██████████████████████████████████████████████████ 100%
```

---

## Module 0 — Reading Data (10%)

**Objective:** Read data from a single table.

**Main concepts:** `SELECT`, filtering with `WHERE`, sorting.

| Sub-concept | % |
|---|---|
| 0.1 `SELECT *` and `FROM` | 2 |
| 0.2 Choosing columns and `AS` | 2 |
| 0.3 `WHERE` with `=` | 3 |
| 0.4 `ORDER BY` and `LIMIT` | 3 |

**Expected outcomes:** Write a query that returns the right columns, finds a single row and sorts the results.

## Module 1 — Filtering and Summarising Data (14%)

**Objective:** Filter with several conditions and summarise data.

**Main concepts:** Conditions, `NULL`, aggregate functions, grouping.

| Sub-concept | % |
|---|---|
| 1.1 Comparisons, `AND` and `OR` | 2 |
| 1.2 `IN` and `BETWEEN` | 2 |
| 1.3 `LIKE` and `IS NULL` | 3 |
| 1.4 `COUNT` and `DISTINCT` | 3 |
| 1.5 `GROUP BY` with `COUNT`, then `SUM`, `AVG`, `MIN` and `MAX` | 4 |

`HAVING` is optional practice once `GROUP BY` is understood.

**Expected outcomes:** Find the rows that match combined conditions, handle missing values correctly, and calculate totals and averages per group.

## Module 2 — Changing Data (16%)

**Objective:** Add, change and remove rows safely.

**Main concepts:** `UPDATE`, `INSERT`, `DELETE`, safe changes.

| Sub-concept | % |
|---|---|
| 2.1 Preview the rows before changing them | 3 |
| 2.2 `UPDATE … SET … WHERE` | 4 |
| 2.3 `INSERT INTO … VALUES` | 3 |
| 2.4 `DELETE … WHERE` | 3 |
| 2.5 What happens without `WHERE` | 3 |

**Expected outcomes:** Change exactly the intended rows, then check the result.

## Module 3 — Data Rules and Bulk Changes (18%)

**Objective:** Change many rows at once while keeping the data valid.

**Main concepts:** Bulk changes, constraints, atomic statements.

| Sub-concept | % |
|---|---|
| 3.1 Updating many rows with one condition | 3 |
| 3.2 `SET col = col - n` and inserting several rows at once | 4 |
| 3.3 `PRIMARY KEY` and `NOT NULL` | 3 |
| 3.4 `CHECK` and `FOREIGN KEY` | 3 |
| 3.5 All or nothing: a failed statement changes no rows | 5 |

**Expected outcomes:** Make bulk changes that can be undone exactly, read constraint errors, and fix the query that caused them.

## Module 4 — Joining Tables (20%)

**Objective:** Combine data from related tables.

**Main concepts:** Keys, `INNER JOIN`, `LEFT JOIN`, joining more than two tables.

| Sub-concept | % |
|---|---|
| 4.1 Primary keys and foreign keys | 3 |
| 4.2 `INNER JOIN … ON` and table aliases | 4 |
| 4.3 Joins with `WHERE` and `ORDER BY` | 4 |
| 4.4 `LEFT JOIN` and finding missing matches | 4 |
| 4.5 Three-table joins and joins with `GROUP BY` | 5 |

**Expected outcomes:** Answer a question that needs two or three tables, and find rows with no match.

## Module 5 — Role-Based Permission Design (4%)

**Objective:** Design roles that give each user only the access they need.

**Main concepts:** Roles, permissions and least privilege.

| Sub-concept | % |
|---|---|
| 5.1 Map users and responsibilities to roles | 1 |
| 5.2 Decide which tables each role can read or change | 2 |
| 5.3 Explain why an action is allowed or denied | 1 |

**Expected outcomes:** Draft a small role-to-permission matrix and explain its choices. No permission-changing commands are required.

## Module 6 — Applied SQL (18%)

**Objective:** Solve one multi-step data problem independently using skills from Modules 0–5.

**Main concepts:** Filtering, aggregation, joins, safe writes and verification within assigned permissions.

| Sub-concept | % |
|---|---|
| 6.1 Investigate: filter, sort and summarise | 4 |
| 6.2 Relate: join tables to identify the target rows | 4 |
| 6.3 Act: check permissions, preview changes and make valid writes | 4 |
| 6.4 Verify: confirm the intended result and check unaffected rows | 6 |

**Expected outcomes:** Use findings from each step to guide the next, write queries without templates and verify the final result.

---

## Out of scope

Self joins, subqueries, `CASE`, `RETURNING`, explicit transactions, `GRANT`/`REVOKE`, `CREATE`/`ALTER` and window functions.
