# Generator (Power Backup)

## What it is

A diesel generator that powers the building when mains power is cut. Each floor has its own power backup.

When a floor loses mains power, its backup turns on automatically. If the whole building loses mains, every floor's backup turns on. How the switch-over happens is not exposed to the player.

Database: `datacenter` (shared by the whole building, not a floor database).

## Main attributes

### 1. State

| Value | Meaning |
|---|---|
| `standby` | Mains is on. Backup waits. |
| `running` | Mains is cut. Backup powers the floor. |
| `fault` | Broken or out of fuel. The floor has no power. |

### 2. Fuel percent

`0` to `100`. At `0`, the state must be `fault`.

## Rules

- One backup per floor.
- `0` fuel means `fault`.

## Tables

```sql
CREATE TABLE mains (
    mains_id text PRIMARY KEY,
    state    text NOT NULL DEFAULT 'live' CHECK (state IN ('live', 'cut'))
);

CREATE TABLE power_backups (
    backup_id    text PRIMARY KEY,
    floor_id     integer NOT NULL UNIQUE CHECK (floor_id BETWEEN 1 AND 5),
    state        text NOT NULL DEFAULT 'standby' CHECK (state IN ('standby', 'running', 'fault')),
    fuel_percent integer NOT NULL DEFAULT 100 CHECK (fuel_percent BETWEEN 0 AND 100),
    CHECK (fuel_percent > 0 OR state = 'fault')
);
```

## Example data

```sql
INSERT INTO mains VALUES ('city-grid', 'live');

INSERT INTO power_backups (backup_id, floor_id, fuel_percent) VALUES
('backup-f1', 1, 80),
('backup-f2', 2, 65),
('backup-f3', 3, 90),
('backup-f4', 4, 40),
('backup-f5', 5, 100);
```

## Example queries

Backups that are low on fuel:

```sql
SELECT floor_id, fuel_percent
FROM power_backups
WHERE fuel_percent < 50;
```

Drain one floor's backup:

```sql
UPDATE power_backups
SET fuel_percent = 0, state = 'fault'
WHERE floor_id = 4;
```

## Links

- **PDU:** a floor whose mains is cut and whose backup is `fault` loses all power.
