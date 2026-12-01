# Alarm

## What it is

An alarm warns the building when something goes wrong. In a real data centre, alarms fire on forced gates, overheating, power loss and lost cameras. Lights flash, sirens sound and security is notified.

In Abaddon, an alarm goes to `triggered` when a major event happens on its floor. The player's action is to set it back to `normal`. Every trigger and reset is kept in a log.

## Where the data lives

Each floor database has its own `alarms` and `alarm_events` tables. There is no shared alarm table.

## Main attribute

### Status (normal / triggered)

| Value | Meaning | What the player sees |
|---|---|---|
| `normal` | All quiet. | Green light on the alarm panel. |
| `triggered` | The event happened. | Red lights flash, siren sounds. |

The game sets an alarm to `triggered`. The player can only change `triggered` → `normal`. Alarms have no on/off switch.

## Trigger list

Every alarm has one `trigger_type`. This list is final.

| `trigger_type` | Watches | Triggers when |
|---|---|---|
| `gate-open` | A gate device | The gate opens, for example the main gate. |
| `chip-disconnect` | The floor | 10 or more chips on the floor disconnect within one minute. |
| `camera-lost` | A camera device | The camera loses power or is switched off. |
| `overheat` | A server device | The server reaches `overheating` (45 °C or more). |
| `power-loss` | A sector | The sector loses power, or the floor's feed becomes `none`. |

## Extra attributes

### Severity

| Value | Meaning |
|---|---|
| `low` | Shown on the alarm panel only. |
| `medium` | A guard responds. |
| `high` | The floor locks down. |
| `critical` | The whole building responds. |

Default severity by trigger:

| `trigger_type` | Severity |
|---|---|
| `gate-open` | `high` |
| `chip-disconnect` | `critical` |
| `camera-lost` | `medium` |
| `overheat` | `high` |
| `power-loss` | `medium` |

### Last triggered at

When the alarm last went off. `NULL` if never.

## Sub-attributes

| Attribute | Meaning | Example |
|---|---|---|
| `alarm_id` | Unique name | `alm-main-gate` |
| `label` | Name on the panel | `Main Gate` |
| `device_id` | Device it watches, for device triggers | `gate-main` |
| `sector_id` | Sector it watches, for `power-loss` | `sec-servers` |

## Alarm log

`alarm_events` stores one row each time an alarm is triggered or reset. It is history only. The game writes `triggered` rows; a player reset writes a `reset` row.

| Column | Meaning |
|---|---|
| `event_id` | Unique number |
| `alarm_id` | Which alarm |
| `event` | `triggered` or `reset` |
| `happened_at` | When |

## Rules the database protects

- `trigger_type` must be in the list above.
- `gate-open`, `camera-lost` and `overheat` need a `device_id` and no `sector_id`.
- `power-loss` needs a `sector_id` and no `device_id`.
- `chip-disconnect` watches the whole floor: no `device_id`, no `sector_id`.
- A `triggered` alarm must have a `last_triggered_at`.

That the watched device has the right type (a gate for `gate-open`, and so on) is checked by a trigger or the app.

## Tables (floor database)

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
    severity          text NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    last_triggered_at timestamptz,
    CHECK (
        (trigger_type IN ('gate-open', 'camera-lost', 'overheat')
            AND device_id IS NOT NULL AND sector_id IS NULL)
     OR (trigger_type = 'power-loss'
            AND sector_id IS NOT NULL AND device_id IS NULL)
     OR (trigger_type = 'chip-disconnect'
            AND device_id IS NULL AND sector_id IS NULL)
    ),
    CHECK (status = 'normal' OR last_triggered_at IS NOT NULL)
);

CREATE TABLE alarm_events (
    event_id    integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    alarm_id    text NOT NULL REFERENCES alarms (alarm_id) ON DELETE CASCADE,
    event       text NOT NULL CHECK (event IN ('triggered', 'reset')),
    happened_at timestamptz NOT NULL DEFAULT now()
);
```

### Example data

```sql
INSERT INTO alarms (alarm_id, label, trigger_type, device_id, sector_id, severity) VALUES
('alm-main-gate',  'Main Gate',         'gate-open',       'gate-main',  NULL,          'high'),
('alm-chips',      'Chip Network',      'chip-disconnect', NULL,         NULL,          'critical'),
('alm-cam-lobby',  'Lobby Camera',      'camera-lost',     'cam-lobby-01', NULL,        'medium'),
('alm-core-heat',  'Core Node 1 Heat',  'overheat',        'srv-core-01', NULL,         'high'),
('alm-bay-power',  'Server Bay Power',  'power-loss',      NULL,         'sec-servers', 'medium');
```

## Example queries

Alarms going off now:

```sql
SELECT label, trigger_type, severity
FROM alarms
WHERE status = 'triggered';
```

Alarms watching a sector's devices:

```sql
SELECT a.label, a.trigger_type
FROM alarms a
JOIN devices d ON d.device_id = a.device_id
WHERE d.sector_id = 'sec-intake';
```

Reset one alarm:

```sql
UPDATE alarms
SET status = 'normal'
WHERE alarm_id = 'alm-main-gate';
```

Alarm history:

```sql
SELECT a.label, e.event, e.happened_at
FROM alarm_events e
JOIN alarms a ON a.alarm_id = e.alarm_id
ORDER BY e.happened_at DESC;
```

## Links to other assets

- **Power Distribution Unit:** `device_id` and `sector_id` point into `devices` and `sectors`. A sector losing power triggers its `power-loss` alarm.
- **Surveillance camera:** a camera without power triggers `camera-lost`.
- **Server:** an overheating server triggers `overheat`.
- **Generator:** a mains cut with no running generator sets every floor's feed to `none`, which triggers `power-loss`.

## Open questions

- Chip disconnect threshold: is 10 chips in one minute right?
- Should a triggered alarm return to `triggered` if its cause is still present after reset?
