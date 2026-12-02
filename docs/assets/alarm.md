# Alarm

## What it is

An alarm goes off when a major event happens on its floor. The game sets it to `triggered`. The player sets it back to `normal`.

Database: `game` (one per floor).

## Main attribute

### Status

| Value | What the player sees |
|---|---|
| `normal` | Green light on the panel. |
| `triggered` | Red lights flash, siren sounds. |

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

## Example data

```sql
INSERT INTO alarms (alarm_id, label, trigger_type, device_id, sector_id) VALUES
('alm-main-gate', 'Main Gate',        'gate-open',       NULL,           NULL),
('alm-chips',     'Chip Network',     'chip-disconnect', NULL,           NULL),
('alm-cam-lobby', 'Lobby Camera',     'camera-lost',     'cam-lobby-01', NULL),
('alm-core-heat', 'Core Node 1 Heat', 'overheat',        'srv-core-01',  NULL),
('alm-bay-power', 'Server Bay Power', 'power-loss',      NULL,           'sec-servers');
```

## Example queries

Alarms going off now:

```sql
SELECT label, trigger_type
FROM alarms
WHERE status = 'triggered';
```

Reset one alarm:

```sql
UPDATE alarms
SET status = 'normal'
WHERE alarm_id = 'alm-main-gate';
```

## Links

- **PDU:** `device_id` and `sector_id` point into `devices` and `sectors`.
