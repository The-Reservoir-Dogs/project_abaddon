# Cooling System

## What it is

Servers turn electricity into heat. Without cooling, a server room gets hot within minutes and the machines shut down to avoid damage. In a real data centre, cooling is one of the most important systems.

## Cooling units

| Unit | What it does | Existing props |
|---|---|---|
| Air handler | Fan unit that pushes cold air into a sector and pulls hot air out. | `server-air-handler`, `reactor-air-handler` |
| Coolant pump | Pushes cold liquid through pipes to carry heat away. | `coolant-pump-01` (Coolant Loop A), `coolant-pump-02` (Coolant Loop B) |

These props exist on the Ground Floor today with no cooling data yet.

## Where the data lives

`cooling_units` lives in each floor database. Every unit is also a row in that floor's `devices` table, which gives it a sector and power. See [power_distribution_unit.md](power_distribution_unit.md).

## Main attributes

### 1. Power state (on / off)

Stored once, on the unit's `devices` row.

| Value | Meaning | What the player sees |
|---|---|---|
| `on` | Running. | Fan spins, green light, running sound. |
| `off` | Stopped. | Fan still, red light, silent. |

A unit whose sector or PDU has no power stops even if its switch is `on`. The real answer is `device_power.has_power`.

### 2. Fan speed (RPM)

Revolutions per minute. Faster fans cool more.

| RPM | Meaning | What the player sees |
|---|---|---|
| `0` | Stopped | Fan still |
| `1 – 799` | Low, weak cooling | Fan turns slowly |
| `800 – 2400` | Normal | Fan spins steadily |
| `2401 – 3000` | Maximum, loud | Fan spins fast |

## Extra attribute

### Cools sector

`cools_sector_id` is the sector the unit sends cold to. A unit can sit in the Cooling Plant and cool the Server Bay. Joining it with `devices` shows which servers depend on it.

## Sub-attributes

| Attribute | Meaning | Example |
|---|---|---|
| `unit_id` | Unique name, also its `device_id` | `coolant-pump-01` |
| `label` | Name shown in the world | `Coolant Loop A` |
| `unit_type` | `air-handler` or `coolant-pump` | `coolant-pump` |

## Rules the database protects

- RPM is `0` to `3000`.
- `unit_id` must exist in `devices`.
- `cools_sector_id` must exist in `sectors`.
- RPM is `0` when the unit's device is `off`, and above `0` when it is `on` (trigger or app check, since power is on `devices`).

## Table (floor database)

```sql
CREATE TABLE cooling_units (
    unit_id         text PRIMARY KEY REFERENCES devices (device_id) ON DELETE CASCADE,
    label           text NOT NULL,
    unit_type       text NOT NULL CHECK (unit_type IN ('air-handler', 'coolant-pump')),
    cools_sector_id text NOT NULL REFERENCES sectors (sector_id),
    fan_rpm         integer NOT NULL DEFAULT 1200 CHECK (fan_rpm BETWEEN 0 AND 3000)
);
```

### Example data

```sql
INSERT INTO cooling_units (unit_id, label, unit_type, cools_sector_id, fan_rpm) VALUES
('server-air-handler', 'Server Air Handler', 'air-handler',  'sec-servers', 1400),
('coolant-pump-01',    'Coolant Loop A',     'coolant-pump', 'sec-servers', 1100);
```

## Example queries

All cooling units:

```sql
SELECT c.label, d.power_state, c.fan_rpm
FROM cooling_units c
JOIN devices d ON d.device_id = c.unit_id;
```

Units running slowly:

```sql
SELECT label, fan_rpm
FROM cooling_units
WHERE fan_rpm BETWEEN 1 AND 799;
```

Servers each unit keeps cool:

```sql
SELECT c.label AS unit, sv.label AS server, sv.role
FROM cooling_units c
JOIN devices d ON d.sector_id = c.cools_sector_id
JOIN servers sv ON sv.server_id = d.device_id;
```

Slow one fan:

```sql
UPDATE cooling_units
SET fan_rpm = 400
WHERE unit_id = 'server-air-handler';
```

## Links to other assets

- **Power Distribution Unit:** power comes from the unit's sector and the floor PDU.
- **Server:** servers in `cools_sector_id` heat up when cooling is weak.
- **Vent:** air handlers push air into vents; vents decide which sectors get it.
- **Generator:** the Cooling Plant sector is priority `2`. At `shed_level = 1` it loses power.

## Open questions

- Should sector temperature rise in the game when cooling is low, or only change how units look?
- Can a unit break down on its own?
