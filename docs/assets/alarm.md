# Alarm

## What it is

An alarm goes off when a major event happens on its floor. The game sets it to `triggered`. The player sets it back to `normal`.

Database: `game` (one per floor).

## Semi-2D presentation

Keep the panel's status lights visible from overhead. The siren reinforces the visible state change.

## Main attribute

### Status

| Value | What the player sees |
|---|---|
| `normal` | Green light on the panel. |
| `triggered` | The panel flashes red and the siren sounds. |

The player can only change `triggered` → `normal`.

## Triggers

| `trigger_type` | Triggers when |
|---|---|
| `gate-open` | The main gate opens. |
| `chip-disconnect` | 10 or more chips on the floor disconnect within one minute. |
| `camera-lost` | A camera loses power. |
| `overheat` | A server reaches 45 °C or more. |
| `power-loss` | A sector loses power. |

`camera-lost` and `overheat` point to a device. `power-loss` points to a sector. `gate-open` and `chip-disconnect` cover the whole floor.

## Extra attribute

### Last triggered at

When the alarm last went off. `NULL` if never.

## Rules

- `trigger_type` must be in the list above.
- Each trigger type points only to what it needs (device, sector or neither).

## Table

```sql
CREATE TABLE alarms (
    alarm_id          text PRIMARY KEY,
    label             text NOT NULL,
    trigger_type      text NOT NULL CHECK (trigger_type IN (
        'gate-open', 'chip-disconnect', 'camera-lost', 'overheat', 'power-loss'
    )),
    device_id         text REFERENCES devices (device_id) ON DELETE CASCADE,
    sector_id         text REFERENCES sectors (sector_id) ON DELETE CASCADE,
    status            text NOT NULL DEFAULT 'normal' CHECK (status IN ('normal', 'triggered')),
    last_triggered_at timestamptz,
    CHECK (
        (trigger_type IN ('camera-lost', 'overheat') AND device_id IS NOT NULL AND sector_id IS NULL)
     OR (trigger_type = 'power-loss' AND sector_id IS NOT NULL AND device_id IS NULL)
     OR (trigger_type IN ('gate-open', 'chip-disconnect') AND device_id IS NULL AND sector_id IS NULL)
    )
);
```

## Links

- **PDU:** `device_id` and `sector_id` point into `devices` and `sectors`.
