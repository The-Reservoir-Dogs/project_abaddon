# Cooling System

## What it is

Coolant pumps push cold liquid through pipes to carry heat away from servers. Without cooling, servers overheat within minutes.

Database: `game` (one per floor). Each cooling unit is also a row in `devices`, which gives it a sector and power.

## Semi-2D presentation

Use a 3D pump model with motion and a status cue visible from overhead. Keep editable pumps separate from static pipe art.

## Main attributes

### 1. Power state (on / off)

Stored on the unit's `devices` row.

| Value | What the player sees |
|---|---|
| `on` | Pump running, green light. |
| `off` | Pump still, red light. |

A unit whose sector or PDU is off also stops.

### 2. Fan speed (RPM)

| RPM | Meaning |
|---|---|
| `0` | Stopped |
| `1 – 799` | Low |
| `800 – 2400` | Normal |
| `2401 – 3000` | Maximum |

## Rules

- RPM is `0` to `3000`.
- `unit_id` must exist in `devices`.

## Table

```sql
CREATE TABLE cooling_units (
    unit_id text PRIMARY KEY REFERENCES devices (device_id) ON DELETE CASCADE,
    fan_rpm integer NOT NULL DEFAULT 1200 CHECK (fan_rpm BETWEEN 0 AND 3000)
);
```

## Links

- **PDU:** power comes from the unit's sector.
- **Server:** servers heat up when cooling is weak.
