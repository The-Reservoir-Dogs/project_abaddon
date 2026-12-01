# Desktop Workstation

## What it is

A desktop workstation is a desk with a computer, screen and keyboard. In a real data centre, each workstation belongs to one operator and sits in a fixed place.

A desktop has no behaviour of its own. It does not move, heat up or change state. It holds information: who works there and which task is linked to it.

## Where the data lives

`desktops`, `missions` and `sub_missions` live in each floor database. Every desktop is also a row in that floor's `devices` table, which gives it a sector and power. See [power_distribution_unit.md](power_distribution_unit.md).

Because each floor has its own database, a desk can only point at missions on its own floor. No `floor_id` column is needed.

`missions` and `sub_missions` describe tasks in the world. The player's progress is saved separately and cannot be changed with SQL.

## Keys

```text
missions (mission_id PK)
 └── sub_missions (sub_mission_id PK, mission_id FK)
      └── desktops (desktop_id PK, sub_mission_id FK)
devices (device_id PK)
 └── desktops (desktop_id FK)
```

## Main attributes

### 1. Sub-mission (`sub_mission_id`)

The task linked to this desk. `NULL` if none.

| Value | What the player sees |
|---|---|
| A sub-mission ID | Screen glows. Marker above the desk. |
| `NULL` | Screen shows the default logo. |

### 2. Operator (`operator_name`)

The person assigned to the desk. `NULL` if the desk is empty. Unique per floor, so a name finds exactly one desk.

## Extra attributes

### Screen note

Short text shown on the screen, up to 120 characters.

### Power

Stored once, on the desk's `devices` row. A desk without power shows a dark screen. Its data is still in the table.

## Sub-attributes

| Attribute | Meaning | Example |
|---|---|---|
| `desktop_id` | Unique name, also its `device_id` | `desk-01` |
| `label` | Name shown in the world | `Intake Desk` |

## Rules the database protects

- `desktop_id` must exist in `devices`.
- `sub_mission_id` must exist in `sub_missions` or be `NULL`.
- A sub-mission must belong to a real mission.
- `operator_name` is unique.
- A mission cannot be deleted while sub-missions point to it.

## Tables (floor database)

```sql
CREATE TABLE missions (
    mission_id text PRIMARY KEY,
    title      text NOT NULL
);

CREATE TABLE sub_missions (
    sub_mission_id text PRIMARY KEY,
    mission_id     text NOT NULL REFERENCES missions (mission_id) ON DELETE RESTRICT,
    title          text NOT NULL
);

CREATE TABLE desktops (
    desktop_id     text PRIMARY KEY REFERENCES devices (device_id) ON DELETE CASCADE,
    label          text NOT NULL,
    operator_name  text UNIQUE,
    sub_mission_id text REFERENCES sub_missions (sub_mission_id) ON DELETE SET NULL,
    screen_note    text CHECK (length(screen_note) <= 120)
);
```

### Example data

```sql
INSERT INTO missions (mission_id, title)
VALUES ('m-floor-1', 'Reach Floor 2');

INSERT INTO sub_missions (sub_mission_id, mission_id, title)
VALUES ('sm-find-desk', 'm-floor-1', 'Find your desk');

INSERT INTO desktops (desktop_id, label, operator_name, sub_mission_id)
VALUES ('desk-01', 'Intake Desk', 'Riley', 'sm-find-desk');
```

## Example queries

Find a desk by operator:

```sql
SELECT desktop_id, label
FROM desktops
WHERE operator_name = $1;
```

Desks linked to a task:

```sql
SELECT d.label, s.title
FROM desktops d
JOIN sub_missions s ON s.sub_mission_id = d.sub_mission_id;
```

Empty desks:

```sql
SELECT label
FROM desktops
WHERE operator_name IS NULL;
```

Desks without power:

```sql
SELECT d.label
FROM desktops d
JOIN device_power dp ON dp.device_id = d.desktop_id
WHERE dp.has_power = false;
```

## Links to other assets

- **Power Distribution Unit:** power comes from the desk's sector and the floor PDU.

## Open questions

- Should later floors use a `staff` table and `operator_id` instead of `operator_name`?
- Can the player write screen notes?
