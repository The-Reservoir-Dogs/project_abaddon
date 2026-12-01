# Generator

## What it is

A generator is a large diesel engine that makes electricity. In a real data centre, it waits quietly while normal city power, called **mains power**, runs the building. If mains power fails, a special switch notices within a second and tells the generator to start. About ten to fifteen seconds later, the generator is running and the building has power again. Batteries (the UPS) keep the most important machines alive during that short gap.

Real data centres test their generators every month and keep enough fuel to run for one or two days. A generator is the building's last line of defence.

In Abaddon, the generator is the Sentinels' insurance. The player can cut power to a sector or a whole floor, but Abaddon never truly goes dark, because the generator wakes up and brings it back. To win, the player must learn how the generator thinks: what it powers, what it drops and how long its fuel lasts.

## Where it appears

| Floor | Use |
|---|---|
| Floor 1 | The player reads the generator's status. It sits on `standby`. |
| Floor 2 | Old fuel logs tell when the generator last ran, and why. |
| Floor 4 | The player cuts mains power on purpose and decides what the generator keeps alive. |
| Floor 5 | The Core relies on the generator in the finale. The player starves it. |

The generator itself sits in the **Generator Yard** sector on Floor 4, the plant floor.

## How it fits into the power design

The PDU file describes power flowing down: floor PDU → sectors → devices. The generator adds a second source at the top.

```text
            Mains power (city)          Generator
                  │                         │
                  └──── Transfer switch ────┘
                             │
                     PDU of each floor
                             │
                          Sectors
                             │
                          Devices
```

- While mains power is `live`, every PDU uses mains power and the generator waits on `standby`.
- When mains power is `cut`, the transfer switch moves the PDUs to the generator. The generator starts and changes to `running`.
- The generator is smaller than mains power. It cannot power every sector, so it drops the least important ones. This is called **load shedding**.

## Main attributes

### 1. State (standby / running / fault)

| Value | Meaning | What the player sees |
|---|---|---|
| `standby` | Waiting. Mains power is running the building. | Engine quiet. Small amber light. |
| `running` | Making power for the building. | Engine roars, the floor shakes, exhaust smoke outside the window. |
| `fault` | Broken or out of fuel. Cannot make power. | Engine silent, red warning light, smell of diesel. |

**Why it matters:** `standby` is a promise. Abaddon trusts that promise. If the player turns it into `fault` before cutting mains power, the promise breaks and the building goes truly dark.

### 2. Fuel percent

How much diesel is left, from `0` to `100`.

| Fuel | Meaning |
|---|---|
| `60 – 100` | Healthy. Can run for many hours. |
| `20 – 59` | Low. Warning light on the fuel tank. |
| `1 – 19` | Critical. The generator will stop soon. |
| `0` | Empty. The generator falls into `fault`. |

**Why it matters:** Fuel is a clock. Once the generator is running, every minute burns fuel. The player can use this: drain the tank and the generator cannot save Abaddon for long.

## Extra attributes

### Shed level

How many priority levels of sectors the generator keeps powered while it runs.

Every sector gets a `priority`:

| Priority | Meaning | Example sectors |
|---|---|---|
| `1` | Critical. Must never go dark. | Control Vault, Server Bay |
| `2` | Important. | Cooling Plant, Security Office |
| `3` | Comfort. Nice to have. | Break Room, Transit Corridor, Shelter |

The generator's `shed_level` decides which priorities it keeps:

| `shed_level` | Sectors that keep power |
|---|---|
| `1` | Only priority 1 |
| `2` | Priority 1 and 2 |
| `3` | All sectors |

**Why it matters:** Shed level turns a blackout into a choice. When the generator runs, the player decides who keeps power. Changing one sector's `priority` can save the shelter or sacrifice the cameras.

### Capacity

How much power the generator can make, in kilowatts (kW). Every sector also has a `load_kw`: how much power it needs.

**Why it matters:** The sectors kept on by the shed level must fit inside the generator's capacity. If they do not fit, the generator overloads and falls into `fault`. This gives the player a simple maths puzzle with `SUM` and `GROUP BY`: will the sectors I choose fit?

## Sub-attributes

| Attribute | Meaning | Example |
|---|---|---|
| `generator_id` | Unique name | `gen-01` |
| `label` | Name shown in the world | `Diesel Generator 1` |
| `sector_id` | Where it sits | `sec-gen-yard` |
| `last_run_at` | When it last ran | `2042-11-03 02:14` |

## Rules the database protects

- State must be `standby`, `running` or `fault`.
- A generator with `0` fuel must be in `fault`.
- A generator can only be `running` while mains power is `cut`.
- `shed_level` must be `1`, `2` or `3`.
- Every PDU is linked to exactly one generator.

## Database design

### New and changed tables

| Table | One row is | Primary key | Points to |
|---|---|---|---|
| `world.mains` | The building's city power feed | `mains_id` | Nothing |
| `world.generators` | One generator | `generator_id` | `sectors` (where it sits) |
| `world.pdus` | Gets a `generator_id` | `pdu_id` | `generators` |
| `world.sectors` | Gets a `priority` and `load_kw` | `sector_id` | unchanged |
| `world.generator_runs` | One past run of a generator | `run_id` | `generators` |

```text
mains (mains_id PK)
generators (generator_id PK, sector_id FK)
 ├── pdus (pdu_id PK, generator_id FK)
 │    └── sectors (sector_id PK, pdu_id FK, priority, load_kw)
 │         └── devices
 └── generator_runs (run_id PK, generator_id FK)
```

### SQL

```sql
CREATE TABLE world.mains (
    mains_id text PRIMARY KEY,
    state    text NOT NULL DEFAULT 'live' CHECK (state IN ('live', 'cut'))
);

CREATE TABLE world.generators (
    generator_id text PRIMARY KEY,
    label        text NOT NULL,
    sector_id    text NOT NULL REFERENCES world.sectors (sector_id),
    state        text NOT NULL DEFAULT 'standby' CHECK (state IN ('standby', 'running', 'fault')),
    fuel_percent integer NOT NULL DEFAULT 100 CHECK (fuel_percent BETWEEN 0 AND 100),
    shed_level   integer NOT NULL DEFAULT 2 CHECK (shed_level BETWEEN 1 AND 3),
    capacity_kw  integer NOT NULL CHECK (capacity_kw > 0),
    last_run_at  timestamptz,
    CHECK (fuel_percent > 0 OR state = 'fault')
);

ALTER TABLE world.pdus
    ADD COLUMN generator_id text REFERENCES world.generators (generator_id);

ALTER TABLE world.sectors
    ADD COLUMN priority integer NOT NULL DEFAULT 2 CHECK (priority BETWEEN 1 AND 3),
    ADD COLUMN load_kw  integer NOT NULL DEFAULT 10 CHECK (load_kw >= 0);

CREATE TABLE world.generator_runs (
    run_id       integer PRIMARY KEY,
    generator_id text NOT NULL REFERENCES world.generators (generator_id),
    started_at   timestamptz NOT NULL,
    ended_at     timestamptz,
    reason       text NOT NULL CHECK (length(reason) <= 120)
);
```

There is a loop in the data: a generator sits in a sector, a sector hangs off a PDU, and a PDU is fed by a generator. To break it, `pdus.generator_id` starts empty. Seed the generator first, link it to the PDUs, then make the column required (see the example data).

The rule "running only while mains is cut" looks at two tables, so it needs a trigger or a check in the app.

The generator sits in a sector, but it also powers PDUs. To avoid a loop in the data, a generator's own sector does not depend on the generator's power.

### Who has power right now (updated view)

The PDU file's `world.device_power` view gains one more step: is there any source feeding the PDU?

```sql
CREATE OR REPLACE VIEW world.device_power AS
SELECT d.device_id,
       d.label,
       s.name AS sector,
       d.power_state = 'on'
         AND s.power_state = 'on'
         AND p.power_state = 'on'
         AND (
               m.state = 'live'
               OR (g.state = 'running' AND s.priority <= g.shed_level)
             ) AS has_power
FROM world.devices d
JOIN world.sectors s ON s.sector_id = d.sector_id
JOIN world.pdus p ON p.pdu_id = s.pdu_id
JOIN world.generators g ON g.generator_id = p.generator_id
CROSS JOIN world.mains m;
```

This view replaces the one in the PDU file. The backup PDU line from the PDU file still applies; it is left out here to keep the view easy to read.

### Example data

```sql
INSERT INTO world.mains VALUES ('city-grid', 'live');

INSERT INTO world.floors VALUES (4, 'The Hideout');
INSERT INTO world.pdus (pdu_id, floor_id, label) VALUES ('pdu-f4', 4, 'Plant Floor Main');
INSERT INTO world.sectors (sector_id, floor_id, pdu_id, name, priority, load_kw)
VALUES ('sec-gen-yard', 4, 'pdu-f4', 'Generator Yard', 1, 5);

INSERT INTO world.generators
    (generator_id, label, sector_id, fuel_percent, shed_level, capacity_kw)
VALUES ('gen-01', 'Diesel Generator 1', 'sec-gen-yard', 72, 2, 120);

INSERT INTO world.generator_runs (run_id, generator_id, started_at, ended_at, reason) VALUES
(1, 'gen-01', '2042-03-01 09:00', '2042-03-01 09:30', 'Monthly test'),
(2, 'gen-01', '2042-11-03 02:14', '2042-11-03 06:40', 'Mains failure during archive wipe'),
(3, 'gen-01', '2044-04-01 09:00', '2044-04-01 09:30', 'Monthly test');

UPDATE world.pdus SET generator_id = 'gen-01';

ALTER TABLE world.pdus ALTER COLUMN generator_id SET NOT NULL;
```

## Example queries

Check the generator before doing anything risky:

```sql
SELECT label, state, fuel_percent, shed_level
FROM world.generators;
```

See which sectors would stay lit on generator power:

```sql
SELECT s.name, s.priority
FROM world.sectors s
JOIN world.pdus p ON p.pdu_id = s.pdu_id
JOIN world.generators g ON g.generator_id = p.generator_id
WHERE s.priority <= g.shed_level;
```

Check whether those sectors fit inside the generator's capacity:

```sql
SELECT g.capacity_kw, SUM(s.load_kw) AS needed_kw
FROM world.generators g
JOIN world.pdus p ON p.generator_id = g.generator_id
JOIN world.sectors s ON s.pdu_id = p.pdu_id
WHERE s.priority <= g.shed_level
GROUP BY g.capacity_kw;
```

Find runs that were not monthly tests:

```sql
SELECT started_at, reason
FROM world.generator_runs
WHERE reason <> 'Monthly test'
ORDER BY started_at;
```

Save the shelter during a blackout:

```sql
UPDATE world.sectors
SET priority = 2
WHERE sector_id = 'sec-shelter';
```

## Stories

### Story 1: The Sleeping Giant (Floor 1)

A low hum comes through the floor of the server room. Zolom notices the player looking down.

**Zolom:** "That's not the servers. That's the generator, four floors down, waiting. Kill every light in this building and it wakes up in fifteen seconds. Abaddon always has a plan B."

The player reads the generator table: `standby`, fuel `72`. No changes yet. From now on, the player knows that cutting power is never the end of the story.

### Story 2: The Night the Lights Went Out (Floor 2)

The player is investigating the missing archivist, Okafor (see the alarm and desktop files). Zolom suggests a new angle.

**Zolom:** "Generators only run in a test or a disaster. Find me a run that wasn't a test."

The player filters `generator_runs` and finds one: `2042-11-03 02:14`, "Mains failure during archive wipe." The same night the archive door alarm went off. The same night Okafor's backup was made.

**Zolom:** "They cut the city power on purpose, so the cameras would go dark while they wiped her. The generator only kept the servers alive."

Three assets, three tables, one story. The player joins the dates and the truth falls out.

### Story 3: Who Gets the Light? (Floor 4)

The Sentinels are searching the plant floor. The rescued people are in the Shelter sector. Zolom has a bold plan.

**Zolom:** "We cut mains power. Every camera on this floor dies. The generator wakes up and decides who gets light. Right now the shelter is priority 3. It'll go dark with the cameras."

Before cutting mains, the player checks which sectors survive, then raises the Shelter's priority to `2`. They lower the Security Office to `3`. They check that the total load still fits the generator's capacity.

Then they cut mains power. The floor goes black. Fifteen seconds of silence. The generator roars. The Server Bay, Cooling Plant and Shelter come back. The Security Office and its cameras stay dark.

**Zolom:** "The generator just picked our side. Ten minutes until someone notices. Move."

If the player forgets to check capacity, the generator overloads and falls into `fault`. Every sector stays dark, including the Shelter, and the player must reset the floor.

### Story 4: Empty Tank (Floor 4)

The generator always saves Abaddon. Zolom wants that to stop before the final push.

**Zolom:** "We don't break it. We just let it get thirsty."

The player lowers the generator's `fuel_percent` to `0`. The database forces its `state` to `fault`. In the Generator Yard, the amber light turns red and the hum under the floor stops.

**Zolom:** "Hear that? Neither will Abaddon."

### Story 5: No Plan B (Floor 5)

In the finale, the player cuts mains power to the whole building. Normally the generator would save the Core. But its tank is empty from Story 4.

Fifteen seconds pass. Nothing. Then the Core's own batteries start to drain, and the player has a short window to finish the shutdown.

**Zolom:** "No city. No diesel. Just batteries and minutes. This is the moment."

This ties the generator to the final sequence: the empty tank is what gives the player their chance.

### Story link: cooling and the generator

The Cooling Plant is priority `2`. If the player cuts mains power with `shed_level = 2`, the cooling stays on.

But Zolom sees another path to "The Heat Wave" (see the cooling system file):

**Zolom:** "Why slow the fans by hand? Lower the generator to shed level 1, then cut mains. The generator keeps the servers running but drops the cooling. Abaddon keeps thinking. It just can't keep cool."

The Core servers stay on but their air stops, and their temperature starts to climb on its own. But the Shelter's Loop B pump is in the Cooling Plant too, so the Shelter loses its cooling as well. The player has to choose: the fast way that puts the Shelter at risk, or the slow way of changing the fans one by one.

This shows the player that one system can be solved from many angles, each with its own cost.

## Lesson: why WHERE matters

If the player runs `UPDATE world.sectors SET priority = 1` without `WHERE`, every sector becomes critical. The next time the generator runs, it tries to power everything, overloads and falls into `fault`. The whole building goes dark with no backup. The player can reset the floor and try again.

## Fun ideas to make it feel like a game

- **The fifteen seconds.** When mains is cut, the screen goes black and a heartbeat sound plays for fifteen seconds before the generator starts. Real data centres have this gap too.
- **Rumble.** While the generator runs, the camera shakes slightly and a fuel gauge appears in the corner, dropping slowly.
- **Shedding animation.** When the generator starts, sectors light up one by one in priority order: critical first, then important, then comfort. Sectors that stay dark are easy to see.
- **Fuel maths.** A side puzzle: how long can the generator run at its current load before the fuel runs out?
- **Gambler achievement.** Run the generator at exactly full capacity without overloading.

## Links to other assets

- **Power Distribution Unit:** every PDU gets its power from mains or its generator. Sectors gain a priority and load.
- **Cooling system:** the Cooling Plant can be shed on purpose to heat the Core.
- **Server:** Server Bay is priority 1 and is always kept alive by the generator.
- **Alarm:** a mains cut triggers a `high` alarm. A generator `fault` triggers a `critical` one.
- **UPS / battery:** covers the fifteen-second gap before the generator starts.

## Not decided yet

- One generator for the whole building, or one per floor?
- Should fuel drain in real time while the generator runs, or only change through SQL?
- With one database per floor, `world.mains` and the generator are shared by every floor. Where does that shared data live?
