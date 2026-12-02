# Desktop Workstation

## What it is

A desk with a computer and screen, assigned to one operator. It has no behaviour. It holds data: who works there and which mission is linked to it.

Database: `game` (one per floor). Each desktop is also a row in `devices`, which gives it a sector and power.

## Missions

One `missions` table holds both main missions and sub-missions.

| `mission_type` | `parent_mission_id` |
|---|---|
| `main` | `NULL` |
| `sub` | The main mission it belongs to |

Missions describe tasks in the world. Player progress is saved separately and cannot be changed with SQL.

## Main attributes

### 1. Mission (`mission_id`)

The mission linked to this desk. `NULL` if none.

### 2. Operator (`operator_name`)

The person assigned to the desk. `NULL` if empty. Unique, so a name finds one desk.

## Rules

- A `main` mission has no parent. A `sub` mission must have one.
- `desktop_id` must exist in `devices`.
- `operator_name` is unique.

## Tables

```sql
CREATE TABLE missions (
    mission_id        text PRIMARY KEY,
    title             text NOT NULL,
    mission_type      text NOT NULL CHECK (mission_type IN ('main', 'sub')),
    parent_mission_id text REFERENCES missions (mission_id) ON DELETE RESTRICT,
    CHECK ((mission_type = 'main') = (parent_mission_id IS NULL))
);

CREATE TABLE desktops (
    desktop_id    text PRIMARY KEY REFERENCES devices (device_id) ON DELETE CASCADE,
    operator_name text UNIQUE,
    mission_id    text REFERENCES missions (mission_id) ON DELETE SET NULL
);
```

## Example data

```sql
INSERT INTO missions (mission_id, title, mission_type, parent_mission_id) VALUES
('m-floor-1',    'Reach Floor 2',  'main', NULL),
('sm-find-desk', 'Find your desk', 'sub',  'm-floor-1');

INSERT INTO desktops (desktop_id, operator_name, mission_id)
VALUES ('desk-01', 'Riley', 'sm-find-desk');
```

## Example queries

Find a desk by operator:

```sql
SELECT desktop_id
FROM desktops
WHERE operator_name = $1;
```

Sub-missions with their main mission:

```sql
SELECT s.title AS sub_mission, m.title AS main_mission
FROM missions s
JOIN missions m ON m.mission_id = s.parent_mission_id;
```

## Links

- **PDU:** power comes from the desk's sector.
