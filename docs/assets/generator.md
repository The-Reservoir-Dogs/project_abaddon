# Generator

## What it is

A generator is a diesel engine that makes electricity. While normal city power (**mains**) runs the building, the generator waits. If mains fails, a transfer switch starts the generator and moves the building onto it within about fifteen seconds. Batteries cover that gap.

A generator is smaller than mains. It cannot power every sector, so it keeps the most important ones and drops the rest. This is called **load shedding**.

## Where the data lives

Mains and the generator serve the whole building, so they live in the shared **data-centre database**, not in any floor database.

| Database | Tables |
|---|---|
| Data-centre database (shared) | `mains`, `generators`, `generator_feeds`, `generator_runs` |
| Floor database (one per floor) | `power_feed` (read-only copy). See [power_distribution_unit.md](power_distribution_unit.md). |

When mains or the generator changes, the game updates each floor's `power_feed` row:

| Mains | Generator | Floor `power_feed.source` |
|---|---|---|
| `live` | any | `mains` |
| `cut` | `running` | `generator` (with the generator's `shed_level`) |
| `cut` | `standby` or `fault` | `none` |

## How it fits the power design

```text
Mains (city) ──┐
               ├── Transfer switch ──▶ each floor's power_feed ──▶ PDU ──▶ sectors ──▶ devices
Generator ─────┘
```

## Main attribute

### State (standby / running / fault)

| Value | Meaning | What the player sees |
|---|---|---|
| `standby` | Waiting. Mains runs the building. | Engine quiet, amber light. |
| `running` | Powering the building. | Engine loud, floor shakes, exhaust. |
| `fault` | Broken or out of fuel. | Engine silent, red light. |

## Extra attributes

### Fuel percent

Diesel left, `0` to `100`.

| Fuel | Meaning |
|---|---|
| `60 – 100` | Healthy |
| `20 – 59` | Low, warning light |
| `1 – 19` | Critical |
| `0` | Empty. State must be `fault`. |

### Shed level

Which sector priorities stay powered while the generator runs. Sector `priority` lives in each floor's `sectors` table.

| `shed_level` | Sectors kept on |
|---|---|
| `1` | Priority 1 only |
| `2` | Priority 1 and 2 |
| `3` | All sectors |

### Capacity

Power the generator can make, in kilowatts. The `load_kw` of all kept sectors must fit inside it, or the generator overloads and falls into `fault`.

## Sub-attributes

| Attribute | Meaning | Example |
|---|---|---|
| `generator_id` | Unique name | `gen-01` |
| `label` | Name shown in the world | `Diesel Generator 1` |
| `floor_id` | Floor where the generator sits | `4` |
| `last_run_at` | When it last ran | `2044-04-01 09:00` |

## Rules the database protects

- State must be `standby`, `running` or `fault`.
- `0` fuel means `fault`.
- `shed_level` is `1`, `2` or `3`.
- Each floor is fed by exactly one generator.
- A generator can only be `running` while mains is `cut` (trigger or app check, since it reads two tables).

## Tables (data-centre database)

```sql
CREATE TABLE mains (
    mains_id text PRIMARY KEY,
    state    text NOT NULL DEFAULT 'live' CHECK (state IN ('live', 'cut'))
);

CREATE TABLE generators (
    generator_id text PRIMARY KEY,
    label        text NOT NULL,
    floor_id     integer NOT NULL CHECK (floor_id BETWEEN 1 AND 5),
    state        text NOT NULL DEFAULT 'standby' CHECK (state IN ('standby', 'running', 'fault')),
    fuel_percent integer NOT NULL DEFAULT 100 CHECK (fuel_percent BETWEEN 0 AND 100),
    shed_level   integer NOT NULL DEFAULT 2 CHECK (shed_level BETWEEN 1 AND 3),
    capacity_kw  integer NOT NULL CHECK (capacity_kw > 0),
    last_run_at  timestamptz,
    CHECK (fuel_percent > 0 OR state = 'fault')
);

CREATE TABLE generator_feeds (
    floor_id     integer PRIMARY KEY CHECK (floor_id BETWEEN 1 AND 5),
    generator_id text NOT NULL REFERENCES generators (generator_id)
);

CREATE TABLE generator_runs (
    run_id       integer PRIMARY KEY,
    generator_id text NOT NULL REFERENCES generators (generator_id),
    started_at   timestamptz NOT NULL,
    ended_at     timestamptz,
    reason       text NOT NULL CHECK (reason IN ('test', 'mains-failure', 'manual'))
);
```

### Example data

```sql
INSERT INTO mains VALUES ('city-grid', 'live');

INSERT INTO generators (generator_id, label, floor_id, fuel_percent, shed_level, capacity_kw)
VALUES ('gen-01', 'Diesel Generator 1', 4, 72, 2, 120);

INSERT INTO generator_feeds (floor_id, generator_id) VALUES
(1, 'gen-01'), (2, 'gen-01'), (3, 'gen-01'), (4, 'gen-01'), (5, 'gen-01');

INSERT INTO generator_runs (run_id, generator_id, started_at, ended_at, reason) VALUES
(1, 'gen-01', '2044-03-01 09:00', '2044-03-01 09:30', 'test'),
(2, 'gen-01', '2044-04-01 09:00', '2044-04-01 09:30', 'test');
```

## Example queries

Generator status:

```sql
SELECT label, state, fuel_percent, shed_level
FROM generators;
```

Runs that were not tests:

```sql
SELECT started_at, reason
FROM generator_runs
WHERE reason <> 'test'
ORDER BY started_at;
```

Cut mains:

```sql
UPDATE mains
SET state = 'cut'
WHERE mains_id = 'city-grid';
```

Keep only critical sectors on generator power:

```sql
UPDATE generators
SET shed_level = 1
WHERE generator_id = 'gen-01';
```

## Links to other assets

- **Power Distribution Unit:** each floor's `power_feed` follows mains and the generator. Sector `priority` and `load_kw` decide shedding.
- **Cooling system:** the Cooling Plant sector is priority `2`. At `shed_level = 1` it loses power.
- **Alarm:** a mains cut triggers a `power-loss` alarm on every floor.

## Open questions

- One generator for the whole building, or one per floor?
- Should fuel drain over time while the generator runs, or only through SQL?
- Capacity check across floors needs each floor's sector loads. Should the game sync them into the data-centre database?
