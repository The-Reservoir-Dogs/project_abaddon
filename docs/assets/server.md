# Server

## What it is

A server is a computer with no screen or keyboard that runs all day in a rack. In a real data centre, servers store data and run programs.

Servers make heat. Real data centres line them up so cold air enters the front of each server and hot air leaves the back. Fronts face a **cold aisle**; backs face a **hot aisle**. Keeping the two apart keeps the room cool.

## Where the data lives

`servers` lives in each floor database. Every server is also a row in that floor's `devices` table, which gives it a sector and power. See [power_distribution_unit.md](power_distribution_unit.md).

## Main attributes

### 1. Temperature

Degrees Celsius. Shown in the world as a heat state.

| Temperature | Heat state | What the player sees |
|---|---|---|
| Below 25 °C | `cold` | Blue status lights. Quiet fans. |
| 25 – 34 °C | `normal` | Green lights. Steady hum. |
| 35 – 44 °C | `hot` | Orange lights. Loud fans. |
| 45 °C and above | `overheating` | Red lights flash. Server throttles. |

Heat state is worked out from `temperature_c`, never stored, so the two cannot disagree.

### 2. Aisle (hot / cold)

Which aisle the server's front faces.

| Value | Meaning | What the player sees |
|---|---|---|
| `cold` | Correct. Takes in cold air. | Blue glow on the aisle floor. |
| `hot` | Wrong way round. Takes in hot air. | Orange glow, heat haze. |

A server facing the wrong way heats up and warms the servers next to it.

## Extra attributes

### Workload

How hard the server is working, `0` to `100`.

- More work makes more heat.
- `0` when the server is off.
- An overheating server must throttle to `20` or less.

### Role

| Value | What it runs |
|---|---|
| `chip-control` | Sends orders to chips. |
| `memory-store` | Stores memory backups. |
| `surveillance` | Records camera video. |
| `scheduling` | Assigns staff and bots to work. |
| `idle` | Nothing. Spare. |

## Sub-attributes

| Attribute | Meaning | Example |
|---|---|---|
| `server_id` | Unique name, also its `device_id` | `srv-core-01` |
| `label` | Name on the front panel | `Core Node 1` |
| `rack_id` | Rack it sits in | `rack-c2` |

## Rules the database protects

- Temperature is `10` to `90`.
- Workload is `0` to `100`.
- At `45 °C` or more, workload is `20` or less.
- `server_id` must exist in `devices`.
- Workload is `0` when the server's device is `off` (trigger or app check, since power is on `devices`).

## Table (floor database)

```sql
CREATE TABLE servers (
    server_id     text PRIMARY KEY REFERENCES devices (device_id) ON DELETE CASCADE,
    label         text NOT NULL,
    rack_id       text NOT NULL,
    role          text NOT NULL CHECK (role IN ('chip-control', 'memory-store', 'surveillance', 'scheduling', 'idle')),
    aisle         text NOT NULL DEFAULT 'cold' CHECK (aisle IN ('hot', 'cold')),
    temperature_c integer NOT NULL DEFAULT 28 CHECK (temperature_c BETWEEN 10 AND 90),
    workload      integer NOT NULL DEFAULT 50 CHECK (workload BETWEEN 0 AND 100),
    CHECK (temperature_c < 45 OR workload <= 20)
);

CREATE VIEW server_heat AS
SELECT server_id,
       label,
       temperature_c,
       CASE
           WHEN temperature_c < 25 THEN 'cold'
           WHEN temperature_c < 35 THEN 'normal'
           WHEN temperature_c < 45 THEN 'hot'
           ELSE 'overheating'
       END AS heat_state
FROM servers;
```

### Example data

```sql
INSERT INTO servers (server_id, label, rack_id, role, temperature_c, workload) VALUES
('srv-intake',  'Intake Block', 'rack-a1', 'chip-control', 27, 60),
('srv-core-01', 'Core Node 1',  'rack-a2', 'memory-store', 31, 45);
```

## Example queries

Hottest servers first:

```sql
SELECT label, temperature_c, workload
FROM servers
ORDER BY temperature_c DESC;
```

Servers facing the wrong way:

```sql
SELECT label, rack_id
FROM servers
WHERE aisle = 'hot';
```

Servers by heat state:

```sql
SELECT heat_state, COUNT(*) AS servers
FROM server_heat
GROUP BY heat_state;
```

Which cooling unit cools each server:

```sql
SELECT sv.label, sv.role, c.label AS cooled_by
FROM servers sv
JOIN devices d ON d.device_id = sv.server_id
JOIN cooling_units c ON c.cools_sector_id = d.sector_id;
```

Raise one server's workload:

```sql
UPDATE servers
SET workload = 95
WHERE server_id = 'srv-intake';
```

## Links to other assets

- **Power Distribution Unit:** power comes from the server's sector and the floor PDU.
- **Cooling system:** units with `cools_sector_id` equal to the server's sector keep it cool.
- **Vent:** low airflow into the server's sector lets it heat up.
- **Alarm:** an overheating server triggers its `overheat` alarm.

## Open questions

- Should temperature change over time after a write, or jump straight to a new value?
- Should turning a server around change `aisle`, or its position in the world?
