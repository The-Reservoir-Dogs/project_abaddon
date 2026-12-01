# Vent

## What it is

A vent is an opening in a wall, floor or ceiling that lets air move between spaces. Behind it is a **duct**, a metal tunnel that carries air. Inside the duct is a **damper**, a flap that controls how much air gets through.

In a real data centre, air handlers push cold air into ducts, and vents release it in front of the servers. Engineers adjust dampers to send more air where it is needed.

Large ducts are wide enough for a person to crawl through.

## Where the data lives

`vents` lives in each floor database. Vents connect the floor's `sectors`. See [power_distribution_unit.md](power_distribution_unit.md).

A vent is not powered, so it is not a row in `devices`.

## How vents connect sectors

```text
   Air handler
        │
        ▼
  [Cooling Plant] ── vent-01 ──▶ [Server Bay]
        │
     vent-02
        │
        ▼
  [Intake Hall]
```

Every vent has a **from** sector and a **to** sector. Together, the vents on a floor form a map of paths for air and, through crawlable ducts, for people.

## Main attributes

### 1. State (open / closed)

| Value | Meaning | What the player sees |
|---|---|---|
| `open` | Air and people can pass. | Slats open, soft breeze sound. |
| `closed` | Nothing passes. | Slats shut, silent. |

### 2. Route (from sector → to sector)

`from_sector_id` and `to_sector_id` are two foreign keys to `sectors` on one row.

## Extra attributes

### Damper percent

| Damper | Airflow |
|---|---|
| `0` | None. Vent must be `closed`. |
| `1 – 40` | Trickle |
| `41 – 80` | Normal |
| `81 – 100` | Full |

### Size

| Value | Meaning |
|---|---|
| `grille` | Small. Air only. |
| `crawlable` | Large duct. Air and people. |

## Sub-attributes

| Attribute | Meaning | Example |
|---|---|---|
| `vent_id` | Unique name | `vent-01` |
| `label` | Name shown in the world | `Server Bay Floor Grille` |
| `air_handler_id` | Cooling unit pushing air into it, if any | `server-air-handler` |

## Rules the database protects

- A vent cannot lead back to its own sector.
- `closed` means damper `0`. `open` means damper above `0`.
- Only one vent per pair of sectors in each direction.
- `air_handler_id` must be a real cooling unit.

## Table (floor database)

```sql
CREATE TABLE vents (
    vent_id        text PRIMARY KEY,
    label          text NOT NULL,
    from_sector_id text NOT NULL REFERENCES sectors (sector_id),
    to_sector_id   text NOT NULL REFERENCES sectors (sector_id),
    air_handler_id text REFERENCES cooling_units (unit_id) ON DELETE SET NULL,
    state          text NOT NULL DEFAULT 'closed' CHECK (state IN ('open', 'closed')),
    damper_percent integer NOT NULL DEFAULT 0 CHECK (damper_percent BETWEEN 0 AND 100),
    size           text NOT NULL DEFAULT 'grille' CHECK (size IN ('grille', 'crawlable')),
    CHECK (from_sector_id <> to_sector_id),
    CHECK ((state = 'closed' AND damper_percent = 0) OR (state = 'open' AND damper_percent > 0)),
    UNIQUE (from_sector_id, to_sector_id)
);
```

### Airflow per sector

Adds up the damper of every open vent into a sector. A vent fed by an air handler only counts if that unit has power.

```sql
CREATE VIEW sector_air AS
SELECT s.sector_id,
       s.name,
       COALESCE(SUM(v.damper_percent) FILTER (
           WHERE v.state = 'open'
             AND (v.air_handler_id IS NULL OR dp.has_power)
       ), 0) AS airflow
FROM sectors s
LEFT JOIN vents v ON v.to_sector_id = s.sector_id
LEFT JOIN device_power dp ON dp.device_id = v.air_handler_id
GROUP BY s.sector_id, s.name;
```

| Airflow | Sector |
|---|---|
| `0` | No air |
| `1 – 60` | Warm |
| `61` and above | Cool |

This counts air one step away. Following air through several sectors needs a recursive query.

### Example data

```sql
INSERT INTO vents (vent_id, label, from_sector_id, to_sector_id, air_handler_id, state, damper_percent, size) VALUES
('vent-01', 'Server Bay Floor Grille', 'sec-cooling', 'sec-servers', 'server-air-handler', 'open',   80, 'grille'),
('vent-02', 'Intake Duct',             'sec-cooling', 'sec-intake',  NULL,                 'closed', 0,  'crawlable');
```

## Example queries

Every vent and where it leads:

```sql
SELECT v.label, f.name AS from_sector, t.name AS to_sector, v.state
FROM vents v
JOIN sectors f ON f.sector_id = v.from_sector_id
JOIN sectors t ON t.sector_id = v.to_sector_id;
```

Crawlable ducts:

```sql
SELECT label, from_sector_id, to_sector_id
FROM vents
WHERE size = 'crawlable';
```

Sectors with low airflow:

```sql
SELECT name, airflow
FROM sector_air
WHERE airflow < 60
ORDER BY airflow;
```

Open one duct:

```sql
UPDATE vents
SET state = 'open', damper_percent = 100
WHERE vent_id = 'vent-02';
```

## Links to other assets

- **Power Distribution Unit:** vents connect the floor's sectors.
- **Cooling system:** `air_handler_id` points to the unit pushing air in. No power, no air.
- **Server:** servers in a sector with low airflow heat up.

## Open questions

- Does the player crawl through ducts, or do NPCs move along routes on their own?
- Should airflow follow several sectors (recursive query), or only one step?
