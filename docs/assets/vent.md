# Vent

## What it is

A vent is an opening in a wall, floor or ceiling that lets air move between spaces. Behind every vent is a **duct**, a metal tunnel that carries air around the building. Inside the duct is a **damper**, a flap that opens and closes to control how much air gets through.

In a real data centre, vents are how cold air reaches the servers. Air handlers push cold air into the ducts. Vents in the floor of the cold aisle let it out right in front of the servers. Other vents above the hot aisle pull the warm air back. Engineers open and close dampers to send more cold air where it is needed and less where it is not.

In Abaddon, vents do two jobs:

1. **They carry air.** Open and close the right vents and you decide which sectors stay cool and which heat up.
2. **They carry people.** The big ducts are wide enough to crawl through. They form a hidden road through the building that the Sentinels never watch.

The Sentinels built the building's air system for their machines. The player uses it for people.

## Where it appears

| Floor | Use |
|---|---|
| Floor 1 | The player reads the vents and sees which sectors are connected. |
| Floor 2 | One crawlable duct leads somewhere not on the map. |
| Floor 4 | The vent route to the Hideout. The player opens a path, one vent at a time. |
| Floor 5 | The player balances airflow to heat the Core and keep the Shelter cool. |

## How vents fit into the building

The PDU file splits each floor into **sectors**. Vents connect sectors to each other, like doors made of air.

```text
     Air Handler (Server Air Handler)
              │ pushes cold air into
              ▼
        [Cooling Plant] ── vent-01 ──▶ [Graveyard] ── vent-03 ──▶ [Security Office]
              │
           vent-02
              │
              ▼
        [Transit Corridor] ── vent-04 ──▶ [Shelter]
```

Every vent has a **from** sector and a **to** sector. Air flows from one to the other. Together, all the vents on a floor form a map, and both air and people can follow it.

- **Air** reaches a sector if there is a path of open vents from a running air handler.
- **A person** can reach a sector if there is a path of open, crawlable vents from where they are.

## Main attributes

### 1. State (open / closed)

| Value | Meaning | What the player sees |
|---|---|---|
| `open` | Air and people can pass. | Grille slats tilted open. Soft breeze sound. Dust moving in the light. |
| `closed` | Nothing passes. | Slats shut flat. Silent. |

**Why it matters:** One closed vent can block a whole route, for air or for people. One open vent can create a new one.

### 2. Route (from sector → to sector)

Every vent points from one sector to another. This is what turns single vents into a network.

**Why it matters:** The route makes vents a puzzle about paths, not just switches. To reach the Shelter, the player must find a chain of vents that connects where they are to where they want to go. In SQL, this is the first time the player follows a chain of joins: vent to vent to vent.

## Extra attributes

### Damper percent

How far the damper inside the duct is open, from `0` to `100`.

| Damper | Airflow |
|---|---|
| `0` | No air. The vent must be `closed`. |
| `1 – 40` | A trickle. |
| `41 – 80` | Normal flow. |
| `81 – 100` | Full blast. |

**Why it matters:** Open and closed are not the only choices. The player can send a little air here and a lot of air there. This is how engineers balance a real data centre, and it gives the cooling puzzles a gentle, precise option.

### Size (grille / crawlable)

| Value | Meaning |
|---|---|
| `grille` | A small vent. Air only. |
| `crawlable` | A large duct. Air and people. |

**Why it matters:** Only crawlable vents can be part of an escape route. A path of open grilles moves air but cannot move a person. The player must filter for the right kind of vent.

## Sub-attributes

| Attribute | Meaning | Example |
|---|---|---|
| `vent_id` | Unique name | `vent-04` |
| `label` | Name shown in the world | `Corridor Floor Duct` |
| `floor_id` | Floor it is on | `4` |
| `air_handler_id` | Air handler pushing air into it, if any | `server-air-handler` |
| `watched` | Whether a motion sensor sits inside the duct | `true` / `false` |

## Rules the database protects

- A vent cannot lead to the same sector it comes from.
- Both sectors must be on the same floor as the vent.
- A `closed` vent has a damper of `0`. An `open` vent has a damper above `0`.
- Only one vent can connect the same two sectors in the same direction.

## Database design

### Tables

| Table | One row is | Primary key | Points to |
|---|---|---|---|
| `world.sectors` | One section of a floor (from the PDU file) | `sector_id` | `floors`, `pdus` |
| `world.vents` | One vent and its duct | `vent_id` | `sectors` (from and to), `cooling_units` (air handler) |
| `world.sector_air` | View: how much cold air each sector gets | — | worked out from vents |

```text
sectors (sector_id PK)
 ├── vents.from_sector_id FK
 └── vents.to_sector_id   FK
cooling_units (air handlers)
 └── vents.air_handler_id FK
```

A vent points at `sectors` twice: once for where air comes from and once for where it goes. This is a new kind of key for the player: two foreign keys on one row, pointing at the same table.

### SQL

```sql
CREATE TABLE world.vents (
    vent_id        text PRIMARY KEY,
    label          text NOT NULL,
    floor_id       integer NOT NULL REFERENCES world.floors (floor_id),
    from_sector_id text NOT NULL REFERENCES world.sectors (sector_id),
    to_sector_id   text NOT NULL REFERENCES world.sectors (sector_id),
    air_handler_id text REFERENCES world.cooling_units (unit_id),
    state          text NOT NULL DEFAULT 'closed' CHECK (state IN ('open', 'closed')),
    damper_percent integer NOT NULL DEFAULT 0 CHECK (damper_percent BETWEEN 0 AND 100),
    size           text NOT NULL DEFAULT 'grille' CHECK (size IN ('grille', 'crawlable')),
    watched        boolean NOT NULL DEFAULT false,
    CHECK (from_sector_id <> to_sector_id),
    CHECK ((state = 'closed' AND damper_percent = 0) OR (state = 'open' AND damper_percent > 0)),
    UNIQUE (from_sector_id, to_sector_id)
);
```

The rule "both sectors on the same floor as the vent" looks at another table, so it needs a trigger or a check in the app.

### How much air each sector gets

Air comes into a sector through every open vent that points at it. The view adds up the damper percent of those vents. Vents fed directly by an air handler only count if that air handler has power (from the PDU and generator files).

```sql
CREATE VIEW world.sector_air AS
SELECT s.sector_id,
       s.name,
       COALESCE(SUM(v.damper_percent) FILTER (
           WHERE v.state = 'open'
             AND (v.air_handler_id IS NULL OR dp.has_power)
       ), 0) AS airflow
FROM world.sectors s
LEFT JOIN world.vents v ON v.to_sector_id = s.sector_id
LEFT JOIN world.device_power dp ON dp.device_id = v.air_handler_id
GROUP BY s.sector_id, s.name;
```

| Airflow | Sector feels |
|---|---|
| `0` | No air. Sector heats up. |
| `1 – 60` | Warm. Servers in the sector drift toward `hot`. |
| `61` and above | Cool. Servers stay `normal` or `cold`. |

This keeps the first version simple: it counts air one step away. Following air through several sectors in a row would need a recursive query, which is a good stretch goal for advanced players.

### Example data

```sql
INSERT INTO world.sectors (sector_id, floor_id, pdu_id, name, priority) VALUES
('sec-f4-plant',     4, 'pdu-f4', 'Cooling Plant',    2),
('sec-f4-graveyard', 4, 'pdu-f4', 'Graveyard',        3),
('sec-f4-corridor',  4, 'pdu-f4', 'Transit Corridor', 3),
('sec-f4-shelter',   4, 'pdu-f4', 'Shelter',          3),
('sec-f4-security',  4, 'pdu-f4', 'Security Office',  2);

INSERT INTO world.devices (device_id, label, device_type, sector_id)
VALUES ('f4-air-handler', 'Plant Air Handler', 'air-handler', 'sec-f4-plant');

INSERT INTO world.cooling_units (unit_id, label, unit_type, cools_sector_id)
VALUES ('f4-air-handler', 'Plant Air Handler', 'air-handler', 'sec-f4-graveyard');

INSERT INTO world.vents
    (vent_id, label, floor_id, from_sector_id, to_sector_id, air_handler_id, state, damper_percent, size, watched)
VALUES
('vent-01', 'Graveyard Floor Grille', 4, 'sec-f4-plant',     'sec-f4-graveyard', 'f4-air-handler', 'open',   80, 'grille',    false),
('vent-02', 'Plant Room Duct',        4, 'sec-f4-plant',     'sec-f4-corridor',  NULL,             'closed', 0,  'crawlable', false),
('vent-03', 'Security Ceiling Grille',4, 'sec-f4-graveyard', 'sec-f4-security',  NULL,             'open',   60, 'grille',    false),
('vent-04', 'Corridor Floor Duct',    4, 'sec-f4-corridor',  'sec-f4-shelter',   NULL,             'closed', 0,  'crawlable', false),
('vent-05', 'Security Office Duct',   4, 'sec-f4-corridor',  'sec-f4-security',  NULL,             'closed', 0,  'crawlable', true);
```

## Example queries

See every vent and where it leads:

```sql
SELECT v.label, f.name AS from_sector, t.name AS to_sector, v.state
FROM world.vents v
JOIN world.sectors f ON f.sector_id = v.from_sector_id
JOIN world.sectors t ON t.sector_id = v.to_sector_id;
```

Find ducts a person can crawl through:

```sql
SELECT label, from_sector_id, to_sector_id
FROM world.vents
WHERE size = 'crawlable' AND watched = false;
```

Find where you can go next from the Transit Corridor:

```sql
SELECT label, to_sector_id
FROM world.vents
WHERE from_sector_id = 'sec-f4-corridor' AND size = 'crawlable';
```

Check which sectors are getting too little air:

```sql
SELECT name, airflow
FROM world.sector_air
WHERE airflow < 60
ORDER BY airflow;
```

Open one duct:

```sql
UPDATE world.vents
SET state = 'open', damper_percent = 100
WHERE vent_id = 'vent-04';
```

## Stories

### Story 1: The Building Breathes (Floor 1)

A cold breeze comes from a grille in the floor of the server room. Zolom notices the player stop to feel it.

**Zolom:** "That air came from a machine three sectors away. Every room in this building is connected by tunnels you can't see. Abaddon uses them to cool its servers. Remember that. Tunnels go both ways."

The player reads the vent table and joins it with sectors twice to see where each vent leads. They sketch the first map of the building's hidden roads.

### Story 2: The Duct to Nowhere (Floor 2)

In the alarm file, the player found an alarm that has never rung, guarding a door not on any map. In the archives, they find the other half of that mystery.

The player lists every crawlable vent on the floor and joins it with sectors. One vent's `to_sector_id` is `sec-sublevel`. The player joins it with `world.sectors` and finds a real row, named `Sublevel`, with no devices and no position on any floor plan. The data knows it exists. The map pretends it does not.

**Zolom:** "A duct to a room that doesn't exist. Built big enough for a person. Somebody wanted a way in that didn't go through a door."

The vent is welded shut for now. It becomes a promise: the player will come back.

### Story 3: The Crawl (Floor 4)

This is the vent route from the main story. The Sentinels are searching the floor. The rescued people must reach the Hideout without crossing any camera.

**Zolom:** "Doors have cameras. Corridors have cameras. Ducts don't. Find me a path of big ducts from the Plant Room to the Shelter."

The player:

1. Filters for crawlable vents.
2. Starts from the Cooling Plant and finds `vent-02` to the Transit Corridor.
3. From the Corridor, finds two choices: `vent-04` to the Shelter and `vent-05` to the Security Office.
4. Notices `vent-05` is `watched`. A motion sensor sits inside it.
5. Opens `vent-02` and `vent-04` only.

In the world, the grilles swing open. The rescued people climb in one by one, and the camera shows their shadows moving through the ducts.

**Zolom:** "Abaddon built these tunnels for air. Today they carry people."

If the player opens `vent-05` by mistake and the group crawls into it, the motion sensor triggers a `medium` alarm and a guard bot heads for the Security Office. The player has to close it and send the group the right way.

### Story 4: Balance the Air (Floor 5)

This is the elegant answer to "The Heat Wave" (see the story link below).

The Core is cooled by the same air system as the Shelter. Every way of heating the Core so far has put the Shelter at risk. Zolom has an idea.

**Zolom:** "We don't need less cold air. We need it in a different place."

The player lowers the damper on the vent into the Control Vault from `100` to `10`, and raises the damper on the vent to the Shelter from `40` to `100`. The total amount of air stays the same. Abaddon sees its air handlers running normally. But the Vault gets a trickle and the Shelter gets a gale.

The Core servers climb from green to orange to red. In the Shelter, the rescued people pull their jackets tighter.

**Zolom:** "Same fans. Same power. Same numbers on Abaddon's screen. We just moved the wind."

### Story link: cooling and vents

The cooling system makes cold air. The vents decide where it goes. Every cooling story in this design has a cost:

| Approach | Asset | Cost |
|---|---|---|
| Slow the fans | Cooling system | Must pick the right loop or the Shelter heats up. |
| Shed the Cooling Plant | Generator | The Shelter loses its cooling too. |
| Cut the Cooling Plant sector | PDU | Both loops stop. |
| **Move the air with dampers** | **Vent** | **None, if the player plans it right.** |

Vents are the cleanest way to win the cooling puzzle, but they are also the hardest. The player must understand sectors, routes and airflow, and use `SUM` to check that the total stays the same. This makes vents the reward for everything the player has learned about the air system.

## Lesson: why WHERE matters

If the player runs `UPDATE world.vents SET state = 'open', damper_percent = 100` without `WHERE`, every vent on the floor opens at once. Cold air pours everywhere, the Core cools down instead of heating up, the motion sensors in the watched ducts trigger, and every route is suddenly visible to the Sentinels. The player can reset the floor and try again.

## Fun ideas to make it feel like a game

- **Air view.** A key shows airflow as moving blue streams from the air handlers through open vents. Thin streams for low dampers, thick ones for high.
- **Duct crawling.** Inside a crawlable duct, the view changes to a tight, dark tunnel with the light from each grille below. The player sees the rooms they pass from above.
- **Listening at the grille.** Standing near an open vent lets the player overhear conversations in the sector on the other side.
- **Route maps.** Every crawlable route the player discovers is added to a hand-drawn map, building up over the whole game.
- **Ghost route achievement.** Move every rescued person to the Shelter without one alarm.
- **Weatherman achievement.** Heat the Core using only dampers, without changing any fan, PDU or generator.

## Links to other assets

- **Cooling system:** air handlers push air into the vents. The vents decide which sectors get it.
- **Power Distribution Unit:** vents connect the sectors defined in the PDU file. An air handler without power pushes no air.
- **Generator:** shedding the Cooling Plant stops the air at the source, so every vent goes still.
- **Server:** servers in a sector with low airflow drift toward `hot` and `overheating`.
- **Alarm:** motion sensors in `watched` ducts trigger alarms when someone crawls through.
- **Surveillance camera:** cameras cover doors and corridors, never ducts. That is why the ducts are the escape route.

## Not decided yet

- Does the player physically crawl through ducts, or do rescued people move along the route on their own?
- Should airflow follow several sectors in a row (recursive query), or only one step?
- What is in the Sublevel?
