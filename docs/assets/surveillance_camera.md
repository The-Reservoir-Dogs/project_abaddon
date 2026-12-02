# Surveillance Camera

## What it is

A CCTV camera watches an area. In the world it shows a vision cone on the floor.

Database: `game` (one per floor). Each camera is also a row in `devices`, which gives it a sector and power.

## Main attributes

### 1. Power state (on / off)

Stored on the camera's `devices` row.

| Value | What the player sees |
|---|---|
| `on` | Red light, vision cone. |
| `off` | Dark, no cone. |

A camera whose sector or PDU is off is also blind.

### 2. Angle

Direction the camera faces, `0` to `359` degrees. The cone turns to match.

## Rules

- Angle is `0` to `359`.
- `camera_id` must exist in `devices`.

## Table

```sql
CREATE TABLE cameras (
    camera_id text PRIMARY KEY REFERENCES devices (device_id) ON DELETE CASCADE,
    angle     integer NOT NULL DEFAULT 0 CHECK (angle BETWEEN 0 AND 359)
);
```

## Example data

```sql
INSERT INTO cameras (camera_id, angle) VALUES ('cam-lobby-01', 90);
```

## Example queries

Turn a camera:

```sql
UPDATE cameras
SET angle = 270
WHERE camera_id = 'cam-lobby-01';
```

Switch a camera off:

```sql
UPDATE devices
SET power_state = 'off'
WHERE device_id = 'cam-lobby-01';
```

Blind cameras:

```sql
SELECT c.camera_id
FROM cameras c
JOIN device_power dp ON dp.device_id = c.camera_id
WHERE dp.has_power = false;
```

## Links

- **PDU:** power comes from the camera's sector.
- **Alarm:** a camera losing power triggers `camera-lost`.
