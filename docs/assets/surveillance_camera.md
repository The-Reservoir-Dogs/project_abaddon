# Surveillance Camera

## What it is

A CCTV camera watches an area. Render the camera as a 3D prop, and draw its coverage cone on the 2D floor plane. The cone follows the gameplay facing direction and disappears when the camera loses power.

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

## Links

- **PDU:** power comes from the camera's sector.
- **Alarm:** a camera losing power triggers `camera-lost`.
