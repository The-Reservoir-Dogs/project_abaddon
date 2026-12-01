# Surveillance Camera

## What it is

A surveillance camera (CCTV) watches an area and sends live video to a security room. In a real data centre, cameras cover every gate, corridor and server row.

In Abaddon, each camera covers a cone of floor space. What is inside the cone is visible to security.

## Where the data lives

`cameras` lives in each floor database. Every camera is also a row in that floor's `devices` table, which gives it a sector and power. See [power_distribution_unit.md](power_distribution_unit.md).

## Main attributes

### 1. Power state (on / off)

Stored once, on the camera's `devices` row.

| Value | Meaning | What the player sees |
|---|---|---|
| `on` | Recording. | Red light blinks. Vision cone on the floor. |
| `off` | Blind. | Light dark. No cone. |

A camera whose sector or PDU has no power is blind even if its switch is `on`. The real answer is `device_power.has_power`.

### 2. Angle

Direction the camera faces, `0` to `359` degrees.

| Angle | Faces |
|---|---|
| `0` | North |
| `90` | East |
| `180` | South |
| `270` | West |

The cone in the world turns to match.

## Extra attributes

### Field of view

How wide the camera sees, `30` to `120` degrees. The cone in the world is exactly this wide.

### Movement

| Value | Meaning |
|---|---|
| `fixed` | Stays at its angle. |
| `sweep` | Turns slowly back and forth around its angle. |

## Sub-attributes

| Attribute | Meaning | Example |
|---|---|---|
| `camera_id` | Unique name, also its `device_id` | `cam-lobby-01` |
| `label` | Name shown in the world | `Lobby East` |
| `watches_sector_id` | Sector it looks into | `sec-intake` |

A camera can be mounted in one sector and look into another. Its power comes from the sector it sits in (`devices.sector_id`), not the one it watches.

## Rules the database protects

- Angle is `0` to `359`.
- Field of view is `30` to `120`.
- `camera_id` must exist in `devices`.
- `watches_sector_id` must exist in `sectors`.

## Table (floor database)

```sql
CREATE TABLE cameras (
    camera_id         text PRIMARY KEY REFERENCES devices (device_id) ON DELETE CASCADE,
    label             text NOT NULL,
    watches_sector_id text NOT NULL REFERENCES sectors (sector_id),
    angle             integer NOT NULL DEFAULT 0 CHECK (angle BETWEEN 0 AND 359),
    field_of_view     integer NOT NULL DEFAULT 60 CHECK (field_of_view BETWEEN 30 AND 120),
    movement          text NOT NULL DEFAULT 'fixed' CHECK (movement IN ('fixed', 'sweep'))
);
```

### Example data

```sql
INSERT INTO cameras (camera_id, label, watches_sector_id, angle, field_of_view, movement) VALUES
('cam-lobby-01', 'Lobby East',       'sec-intake',  90, 60, 'sweep'),
('cam-bay-n',    'Server Bay North', 'sec-servers', 180, 90, 'fixed');
```

## Example queries

Cameras watching one sector:

```sql
SELECT c.label, c.angle, c.movement
FROM cameras c
JOIN sectors s ON s.sector_id = c.watches_sector_id
WHERE s.name = 'Intake Hall';
```

Cameras that are blind:

```sql
SELECT c.label
FROM cameras c
JOIN device_power dp ON dp.device_id = c.camera_id
WHERE dp.has_power = false;
```

Turn one camera:

```sql
UPDATE cameras
SET angle = 270
WHERE camera_id = 'cam-lobby-01';
```

Switch one camera off:

```sql
UPDATE devices
SET power_state = 'off'
WHERE device_id = 'cam-lobby-01';
```

## Links to other assets

- **Power Distribution Unit:** power comes from the camera's sector and the floor PDU.
- **Alarm:** a camera without power triggers its `camera-lost` alarm.

## Open questions

- Does the cone detect the player, or is it visual only?
- How fast does a sweeping camera turn?
