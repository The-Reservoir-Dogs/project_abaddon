# Door

## What it is

A door sits in one passage between two rooms. The player opens or closes it with SQL. A closed door blocks the passage. An open door lets the player walk through.

Database: `game` (one per floor).

## Main attribute

### State

| Value | What the player sees |
|---|---|
| `open` | Panels slide into the frame. Green light. The passage is clear. |
| `closed` | Panels shut the passage. Red light. The passage is solid. |

## Rules

- `door_id` uniquely identifies the door, such as `door1`.
- `state` is `open` or `closed`.

## Table

```sql
CREATE TABLE doors (
    door_id text PRIMARY KEY,
    state   text NOT NULL DEFAULT 'closed' CHECK (state IN ('open', 'closed'))
);
```

### Example placement

Placement stays in the same floor database but outside the asset table. A door can exist in `doors` without a placement; only placed doors appear in `world.scene_objects`. Deleting a door removes its placement; deleting its placement leaves the door record. `axis` is `x` for a door in a horizontal wall and `y` for a door in a vertical wall.

```sql
CREATE TABLE door_placements (
    door_id text PRIMARY KEY REFERENCES doors (door_id) ON DELETE CASCADE,
    x       integer NOT NULL,
    y       integer NOT NULL,
    width   integer NOT NULL CHECK (width > 0),
    height  integer NOT NULL CHECK (height > 0),
    axis    text NOT NULL CHECK (axis IN ('x', 'y'))
);
```

## Links

- [Database boundaries](../../.agents/skills/abaddon-engine/SKILL.md#database-boundaries): common placement and isolation rules.

- **Alarm:** opening the main gate triggers `gate-open`.
- **Lift:** the lift door uses the same `open` / `closed` values in `elevators.door_state`.
