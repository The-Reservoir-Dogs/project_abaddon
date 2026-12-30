# Door

## What it is

A door closes one passage between two rooms. The player opens or closes it with an SQL command. A closed door blocks walking. An open door lets the player through.

Database: `game` (one per floor). Each door is also a row in `devices`, which gives it a sector and power.

## Main attribute

### State

| Value | What the player sees |
|---|---|
| `open` | Panels slide into the frame. Green light. The player can walk through. |
| `closed` | Panels shut the passage. Red light. The passage is solid. |

Open a door:

```sql
UPDATE doors SET state = 'open' WHERE door_id = 'door-ops-crew';
```

## Extra attributes

### Locked

`true` means the door stays `closed`. To open it, the player must unlock it first (`locked = false`). A mission can lock a door to keep the player out of a room.

### Requires power

`true` means the door only moves while its sector has power. When the sector loses power, the door keeps its current state.

## Rules

- `state` is `open` or `closed`.
- A `locked` door must be `closed`.
- `door_id` must exist in `devices` and uses the same ID, such as `door-ops-crew`.
- `room_a` and `room_b` are the two rooms the door joins. They must be different rooms.

## Table

```sql
CREATE TABLE doors (
    door_id        text PRIMARY KEY REFERENCES devices (device_id) ON DELETE CASCADE,
    label          text NOT NULL,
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

Placement stays in the same floor database but outside the asset table. `axis` matches the passage: `x` for a door in a horizontal wall, `y` for a door in a vertical wall.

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
- **Lift:** the lift's own door uses the same `open` / `closed` values in `elevators.door_state`.
