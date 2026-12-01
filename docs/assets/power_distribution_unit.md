# Power Distribution Unit (PDU)

## What it is

A Power Distribution Unit, or PDU, is a power box built for a data centre. It takes one large power supply and splits it into many lines. Every server, camera, door lock and cooling fan gets its power through a PDU.

In a real data centre, power flows down in steps: from the main supply, to a PDU, to a section of the floor, to each machine. Staff can switch each step on or off remotely and see how much power it is using.

In Abaddon, the PDUs decide what is alive in the building. If the player cuts power to a PDU, every sector it feeds goes dark, and every device inside those sectors stops: cameras go blind, doors unlock, fans stop.

## How power flows

Each floor has its own PDU. A floor is split into **sectors**, such as the Server Bay, the Intake Hall or the Cooling Plant. The PDU feeds every sector on its floor, and each sector feeds every device inside it.

```text
Floor 1
└── PDU: Ground Floor Main (pdu-f1)
    ├── Sector: Intake Hall
    │   ├── Camera: Lobby East
    │   ├── Door lock: Main Entrance
    │   └── Desktop: Intake Desk
    ├── Sector: Server Bay
    │   ├── Server: Intake Block
    │   ├── Server: Core Node 1
    │   ├── Network switch: Server Room Switch
    │   ├── Camera: Server Bay North
    │   └── Alarm: Server Bay Heat
    └── Sector: Cooling Plant
        ├── Air handler: Server Air Handler
        ├── Coolant pump: Coolant Loop A
        └── Camera: Plant Room
```

## The power rule

A device has power only when **every step above it is on**.

| PDU | Sector | Device switch | Device has power? |
|---|---|---|---|
| `on` | `on` | `on` | Yes |
| `on` | `on` | `off` | No. The device itself is off. |
| `on` | `off` | `on` | No. Its sector is off. |
| `off` | `on` | `on` | No. The whole floor is off. |

This gives the player three levels of control:

- **Switch off one device.** Only that device stops. Small and precise.
- **Switch off one sector.** Every device in that sector stops at once. For example, the Server Bay has 5 devices, so 5 things go dark together.
- **Switch off the floor PDU.** Every sector and every device on the floor stops. The whole floor goes dark.

The device keeps its own `on` setting while its sector is off. When the sector comes back, the device starts again by itself. The player does not need to switch every device back on.

## Main attributes

### 1. Power state (on / off)

Every PDU, every sector and every device has its own on / off switch.

| Level | `off` means | What the player sees |
|---|---|---|
| PDU | The whole floor loses power. | All lights on the floor go out. Emergency lights turn on. |
| Sector | Only that sector loses power. | That sector goes dark. The rest of the floor stays lit. |
| Device | Only that device stops. | That device's light goes out. |

**Why it matters:** One switch can affect one device, five devices or a whole floor. Choosing the right level is the puzzle.

### 2. Wiring (who feeds what)

Every sector records which PDU feeds it. Every device records which sector it sits in. This is the wiring. It tells the player what will stop when they switch something off.

**Why it matters:** The player must check the wiring before cutting power. Otherwise they may switch off the wrong thing. This is how the game teaches `JOIN`: devices join to sectors, and sectors join to PDUs.

## Extra attributes

### Load percent

How much of the PDU's capacity is being used, from `0` to `100`.

- Below 80: safe.
- 80 to 100: overloaded. The PDU gets warm and shows a warning light.
- When a PDU is `off`, the load is `0`.

**Why it matters:** An overloaded PDU is a clue that something is wrong, and the Sentinels watch for it.

### Backup sector

Some important sectors have a second power line from another floor's PDU. If their own PDU goes off, the backup keeps them running. Real data centres call this redundant power.

**Why it matters:** Cutting a floor's PDU may not be enough. A sector with backup power stays lit, and the player has to find the second line.

## Database design

### Tables

| Table | One row is | Primary key | Points to |
|---|---|---|---|
| `world.floors` | One floor of the building | `floor_id` | Nothing |
| `world.pdus` | The power box of one floor | `pdu_id` | `floors` |
| `world.sectors` | One named section of a floor | `sector_id` | `floors`, `pdus` (main and backup) |
| `world.devices` | One machine that needs power | `device_id` | `sectors` |

```text
floors (floor_id PK)
 └── pdus (pdu_id PK, floor_id FK)
      └── sectors (sector_id PK, floor_id FK, pdu_id FK, backup_pdu_id FK)
           └── devices (device_id PK, sector_id FK)
```

### Rules the database protects

- Each floor has exactly one PDU.
- A sector's main PDU must be on the same floor as the sector.
- A backup PDU must be on a different floor.
- A device must sit in a real sector.
- A PDU that is `off` has a load of `0`.
- A sector cannot be deleted while devices still sit in it.

### SQL

```sql
CREATE TABLE world.floors (
    floor_id integer PRIMARY KEY CHECK (floor_id BETWEEN 1 AND 5),
    name     text NOT NULL
);

CREATE TABLE world.pdus (
    pdu_id       text PRIMARY KEY,
    floor_id     integer NOT NULL UNIQUE REFERENCES world.floors (floor_id),
    label        text NOT NULL,
    power_state  text NOT NULL DEFAULT 'on' CHECK (power_state IN ('on', 'off')),
    load_percent integer NOT NULL DEFAULT 40 CHECK (load_percent BETWEEN 0 AND 100),
    CHECK (power_state = 'on' OR load_percent = 0),
    UNIQUE (pdu_id, floor_id)
);

CREATE TABLE world.sectors (
    sector_id     text PRIMARY KEY,
    floor_id      integer NOT NULL,
    pdu_id        text NOT NULL,
    backup_pdu_id text REFERENCES world.pdus (pdu_id),
    name          text NOT NULL,
    power_state   text NOT NULL DEFAULT 'on' CHECK (power_state IN ('on', 'off')),
    FOREIGN KEY (pdu_id, floor_id) REFERENCES world.pdus (pdu_id, floor_id),
    CHECK (backup_pdu_id IS NULL OR backup_pdu_id <> pdu_id)
);

CREATE TABLE world.devices (
    device_id   text PRIMARY KEY,
    label       text NOT NULL,
    device_type text NOT NULL CHECK (device_type IN (
        'server', 'camera', 'alarm', 'switch', 'desktop',
        'air-handler', 'coolant-pump', 'door-lock'
    )),
    sector_id   text NOT NULL REFERENCES world.sectors (sector_id) ON DELETE RESTRICT,
    power_state text NOT NULL DEFAULT 'on' CHECK (power_state IN ('on', 'off'))
);
```

The "backup PDU must be on a different floor" rule needs a trigger or a check in the app, because a plain `CHECK` cannot look at another table.

### Who has power right now

Whether a device really has power is worked out by a view, never stored. This way the data can never disagree with itself.

```sql
CREATE VIEW world.device_power AS
SELECT d.device_id,
       d.label,
       s.name AS sector,
       d.power_state = 'on'
         AND s.power_state = 'on'
         AND (p.power_state = 'on' OR b.power_state = 'on') AS has_power
FROM world.devices d
JOIN world.sectors s ON s.sector_id = d.sector_id
JOIN world.pdus p ON p.pdu_id = s.pdu_id
LEFT JOIN world.pdus b ON b.pdu_id = s.backup_pdu_id;
```

The game reads `has_power` to decide which devices glow and which go dark. The other asset files (camera, server, switch, cooling, alarm) only need a `device_id` in this table to follow the same rule.

### Example data

```sql
INSERT INTO world.floors VALUES (1, 'The Revelation');

INSERT INTO world.pdus (pdu_id, floor_id, label)
VALUES ('pdu-f1', 1, 'Ground Floor Main');

INSERT INTO world.sectors (sector_id, floor_id, pdu_id, name) VALUES
('sec-intake',  1, 'pdu-f1', 'Intake Hall'),
('sec-servers', 1, 'pdu-f1', 'Server Bay'),
('sec-cooling', 1, 'pdu-f1', 'Cooling Plant');

INSERT INTO world.devices (device_id, label, device_type, sector_id) VALUES
('cam-lobby-01',   'Lobby East',          'camera',       'sec-intake'),
('lock-main',      'Main Entrance',       'door-lock',    'sec-intake'),
('desk-01',        'Intake Desk',         'desktop',      'sec-intake'),
('srv-intake',     'Intake Block',        'server',       'sec-servers'),
('srv-core-01',    'Core Node 1',         'server',       'sec-servers'),
('sw-server-room', 'Server Room Switch',  'switch',       'sec-servers'),
('cam-bay-n',      'Server Bay North',    'camera',       'sec-servers'),
('alm-bay-heat',   'Server Bay Heat',     'alarm',        'sec-servers'),
('server-air-handler', 'Server Air Handler', 'air-handler', 'sec-cooling'),
('coolant-pump-01',    'Coolant Loop A',     'coolant-pump','sec-cooling'),
('cam-plant',      'Plant Room',          'camera',       'sec-cooling');
```

## Example queries

See every sector on a floor and its PDU:

```sql
SELECT s.name, s.power_state, p.label AS pdu
FROM world.sectors s
JOIN world.pdus p ON p.pdu_id = s.pdu_id
WHERE s.floor_id = 1;
```

See what will go dark before switching a sector off:

```sql
SELECT d.label, d.device_type
FROM world.devices d
JOIN world.sectors s ON s.sector_id = d.sector_id
WHERE s.name = 'Server Bay';
```

Count devices in each sector:

```sql
SELECT s.name, COUNT(d.device_id) AS devices
FROM world.sectors s
LEFT JOIN world.devices d ON d.sector_id = s.sector_id
GROUP BY s.name;
```

Switch off one sector:

```sql
UPDATE world.sectors
SET power_state = 'off'
WHERE sector_id = 'sec-servers';
```

Check which devices lost power:

```sql
SELECT label
FROM world.device_power
WHERE has_power = false;
```

## Stories

### Story 1: Lights Out, One at a Time (Floor 1)

Zolom shows the player how power flows on the ground floor.

**Zolom:** "Everything here hangs off one box. That box feeds three sectors. Each sector feeds its machines. Pull a plug high up and everything below it falls."

The player reads the tables only. They count devices per sector and see the Server Bay has 5 devices. Nothing is switched off yet. The player learns the shape of the building's power before they ever touch it.

### Story 2: The Blind Corridor (Floor 4)

The rescued people need to cross the Transit Corridor to reach the Hideout. A camera watches the corridor and the door at the end is locked.

**Zolom:** "We could kill the whole floor, but then everyone knows. Find the smallest switch that does the job."

The player joins devices with sectors and finds the corridor camera and the door lock both sit in the `Transit Corridor` sector, with only a vending machine beside them.

**Zolom:** "Three machines. One switch. Nobody misses a vending machine."

The player switches off that one sector. The camera light fades, the lock clicks open and the vending machine goes dark. The rest of the floor stays lit.

### Story 3: The Sector That Wouldn't Die (Floor 5)

In the Core, the player switches off the floor PDU. Every sector goes dark, except one: the `Control Vault`. Its lights stay on.

**Zolom:** "It's on backup. Another floor is feeding it. Find the second line."

The player joins sectors with PDUs twice, once for the main line and once for the backup, and finds that Floor 4's PDU feeds the Vault. They go back down and cut the backup. The Vault finally goes dark.

This teaches the player to read their results carefully and look for the row that does not fit.

### Story link: cooling and power

In "The Heat Wave" (see the cooling system file), the player must slow the Core's cooling. Switching off the `Cooling Plant` sector would stop every fan at once, but that sector also holds the shelter's Loop B pump.

**Zolom:** "Kill the sector and you cook our own people. Don't touch the sector. Go one level lower."

The player leaves the sector on and changes only the Core's air handler. This teaches the player to choose the right level: device, sector or floor.

## Lesson: why WHERE matters

If the player runs `UPDATE world.sectors SET power_state = 'off'` without `WHERE`, every sector in the building goes dark at once. Every device stops, every alarm goes off and Abaddon locks the building down. The player can reset the floor and try again.

## Fun ideas to make it feel like a game

- **Power map.** A key shows the floor's power tree as glowing lines: PDU to sectors to devices. Dark lines show where power is cut.
- **Countdown flicker.** Before a sector goes dark, its lights flicker for a second so the player sees exactly what is about to switch off.
- **Smallest cut achievement.** Finish a puzzle using the smallest possible power cut.
- **Blackout achievement.** Switch off a whole floor and escape before the lights come back.

## How every asset plugs in

`world.devices` is the backbone of the whole building. Every asset table uses its own ID as a foreign key to `world.devices`. A camera, a server or a desk is a device first, and then something more. This gives every asset a sector and a power line for free, with one rule for power across the whole game.

| Asset table | Primary key is a `device_id` | Extra links |
|---|---|---|
| `world.cameras` | yes | `watches_sector_id` → sector it looks into |
| `world.servers` | yes | cooled through its sector |
| `world.switches` | yes | `uplink_id` → another switch |
| `world.ports` | — | `device_id` → the device on that port |
| `world.alarms` | yes | `watches_device_id` → the device it guards |
| `world.cooling_units` | yes | `cools_sector_id` → sector it cools |
| `world.desktops` | yes | `sub_mission_id`, `operator_id` |
| `world.vents` | no, a vent is a path | `from_sector_id`, `to_sector_id`, `air_handler_id` |
| `world.generators` | no, a generator is a source | feeds every PDU |

One question can now cross the whole building, for example "Which chip-control servers lose cooling if I switch off this sector?":

```sql
SELECT sv.label
FROM world.cooling_units c
JOIN world.devices cd ON cd.device_id = c.unit_id
JOIN world.devices sd ON sd.sector_id = c.cools_sector_id
JOIN world.servers sv ON sv.server_id = sd.device_id
WHERE cd.sector_id = 'sec-cooling'
  AND sv.role = 'chip-control';
```

## Links to other assets

- **Every device asset** (camera, server, switch, desktop, alarm, cooling units): each one has a row in `world.devices` and gets power through its sector.
- **Alarm:** a sector going dark sets off the alarms of the devices inside it.
- **Cooling system:** the Cooling Plant sector holds both loops. Cutting the sector stops both.
- **Generator:** feeds every PDU when mains power is cut, and keeps only the sectors with high enough priority.

## Not decided yet

- Should every asset table get a `sector_id` column directly, or keep a single shared `world.devices` table?
- With one database per floor, how does the Core's backup line reach Floor 4's PDU? It may need to be a story rule instead of a real foreign key.
- How long before a Sentinel technician arrives to switch a sector back on?
