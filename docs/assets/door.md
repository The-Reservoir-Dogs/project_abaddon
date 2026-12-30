# Door

## What it is

A door sits in one passage between two rooms. The player opens or closes it with SQL. A closed door blocks the passage. An open door lets the player walk through.

Database: `game` (one per floor). Each door is also a row in `devices`, which gives it a sector and power. `devices.device_type` gains the value `door`.

## Main attributes

### 1. State

| Value | What the player sees |
|---|---|
| `open` | Panels slide into the frame. Green light. The passage is clear. |
| `closed` | Panels shut the passage. Red light. The passage is solid. |

### 2. Rooms (`room_a`, `room_b`)

The two rooms the door joins.

## Extra attributes

### Locked

`true` keeps the door `closed`. Unlock it first (`locked = false`), then open it.

### Requires power

`true` means the door only moves while it has power. Without power it keeps its current state.

## Rules

- `state` is `open` or `closed`.
- A locked door must be `closed`.
- `room_a` and `room_b` must be different.
- `door_id` must exist in `devices` and uses the same ID, such as `door1`.

## Table

```sql
CREATE TABLE doors (
    door_id        text PRIMARY KEY REFERENCES devices (device_id) ON DELETE CASCADE,
    room_a         text NOT NULL,
    room_b         text NOT NULL,
    state          text NOT NULL DEFAULT 'closed' CHECK (state IN ('open', 'closed')),
    locked         boolean NOT NULL DEFAULT false,
    requires_power boolean NOT NULL DEFAULT true,
    CHECK (room_a <> room_b),
    CHECK (NOT locked OR state = 'closed')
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

- **PDU:** power comes from the door's sector.
- **Alarm:** opening the main gate triggers `gate-open`.
- **Lift:** the lift door uses the same `open` / `closed` values in `elevators.door_state`.
