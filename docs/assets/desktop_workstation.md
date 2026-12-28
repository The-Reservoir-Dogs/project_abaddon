# Desktop Workstation

## What it is

A desk with a computer and screen, assigned to one operator. It has no behaviour. The floor record holds its operator; the private gameplay database can link the desk to a mission.

Database: `game` (one per floor). Each desktop is also a row in `devices`, which gives it a sector and power.

## Missions

In the private gameplay database, one `missions` table holds both main missions and sub-missions. An optional desk binding identifies the floor and `desktop_id` and references a mission in that same private database. It is not a foreign key into the floor database.

| `mission_type` | `parent_mission_id` |
|---|---|
| `main` | `NULL` |
| `sub` | The main mission it belongs to |

Mission completion lives in the player save database, not the floor database. Player SQL cannot read or edit either private store.

## Main attribute

### Operator (`operator_name`)

The person assigned to the desk. `NULL` if empty. Unique, so a name finds one desk.

## Rules

- A `main` mission has no parent. A `sub` mission must have one.
- `desktop_id` must exist in `devices` and uses the same ID, such as `desk1`. See [Object IDs](../plan.md#object-ids).
- `operator_name` is unique.

## Tables

Private gameplay database:

```sql
CREATE TABLE missions (
    mission_id        text PRIMARY KEY,
    title             text NOT NULL,
    mission_type      text NOT NULL CHECK (mission_type IN ('main', 'sub')),
    parent_mission_id text REFERENCES missions (mission_id) ON DELETE RESTRICT,
    CHECK ((mission_type = 'main') = (parent_mission_id IS NULL))
);
```

Floor database:

```sql
CREATE TABLE desktops (
    desktop_id    text PRIMARY KEY REFERENCES devices (device_id) ON DELETE CASCADE,
    operator_name text UNIQUE
);
```

### Example placement

Placement stays in the same floor database but outside the asset table. A desk can exist in `desktops` without a placement; only placed desks appear in `world.scene_objects`. Deleting a desk removes its placement; deleting its placement leaves the desk record.

```sql
CREATE TABLE desktop_placements (
    desktop_id text PRIMARY KEY REFERENCES desktops (desktop_id) ON DELETE CASCADE,
    x          integer NOT NULL,
    y          integer NOT NULL,
    width      integer NOT NULL CHECK (width > 0),
    height     integer NOT NULL CHECK (height > 0)
);
```

## Links

- [Database boundaries](../../.agents/skills/abaddon-engine/SKILL.md#database-boundaries): common placement and isolation rules.

- **PDU:** power comes from the desk's sector.
