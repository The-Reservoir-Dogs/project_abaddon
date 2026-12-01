# Power Distribution Unit (PDU)

## What it is

A Power Distribution Unit (PDU) splits one large power supply into many lines. Every powered device on a floor gets its power through the floor's PDU.

In a real data centre, power flows down in steps: main supply → PDU → section of the floor → each machine. Each step can be switched on or off.

## Where the data lives

| Database | Tables |
|---|---|
| Floor database (one per floor) | `pdus`, `sectors`, `devices`, `power_feed`, view `device_power` |
| Data-centre database (shared) | Mains and generator. See [generator.md](generator.md). |

A floor database never reads another floor's database.

## How power flows

Each floor has one PDU. A floor is split into **sectors**, for example Intake Hall, Server Bay or Cooling Plant. The PDU feeds every sector, and each sector feeds the devices inside it.

```text
PDU (pdu-main)
├── Sector: Intake Hall
│   ├── Camera: Lobby East
│   ├── Gate: Main Gate
│   └── Desktop: Intake Desk
├── Sector: Server Bay
│   ├── Server: Intake Block
│   ├── Server: Core Node 1
│   └── Camera: Server Bay North
└── Sector: Cooling Plant
    ├── Air handler: Server Air Handler
    └── Coolant pump: Coolant Loop A
```

## The power rule

A device has power only when every step above it is on and the floor is fed.

| Feed | PDU | Sector | Device | Has power? |
|---|---|---|---|---|
| fed | `on` | `on` | `on` | Yes |
| fed | `on` | `on` | `off` | No |
| fed | `on` | `off` | `on` | No |
| fed | `off` | `on` | `on` | No |
| none | `on` | `on` | `on` | No |

A device keeps its own `on` setting while its sector is off. When the sector returns, the device starts again by itself.

## Main attributes

### 1. Power state (on / off)

PDU, sector and device each have their own switch.

| Level | `off` means | What the player sees |
|---|---|---|
| PDU | Whole floor loses power. | All lights out. Emergency lights on. |
| Sector | Only that sector loses power. | That sector goes dark. |
| Device | Only that device stops. | That device's light goes out. |

### 2. Wiring

Every sector belongs to the PDU. Every device records the sector it sits in. Wiring shows what stops when a switch goes off.

## Extra attributes

### Load percent

How much of the PDU's capacity is in use, `0` to `100`.

- Below 80: safe.
- 80 to 100: overloaded, warning light.
- `0` when the PDU is `off`.

### Priority and load (sectors)

Each sector has a `priority` (`1` critical, `2` important, `3` comfort) and a `load_kw`. The generator uses these to decide which sectors stay on during a mains cut. See [generator.md](generator.md).

## Power feed

`power_feed` is a single read-only row in the floor database. The game writes it from the data-centre database so the floor knows whether it is fed:

| Column | Values |
|---|---|
| `source` | `mains`, `generator`, `none` |
| `shed_level` | `1` – `3`. Sectors with `priority <= shed_level` stay on while on `generator`. |

The player cannot edit `power_feed`. It changes only when mains or the generator changes.

## Rules the database protects

- One PDU per floor.
- A device must sit in a real sector.
- A sector cannot be deleted while devices sit in it.
- A PDU that is `off` has a load of `0`.
- `power_feed` has exactly one row.

## Tables

```sql
CREATE TABLE pdus (
    pdu_id       text PRIMARY KEY,
    label        text NOT NULL,
    power_state  text NOT NULL DEFAULT 'on' CHECK (power_state IN ('on', 'off')),
    load_percent integer NOT NULL DEFAULT 40 CHECK (load_percent BETWEEN 0 AND 100),
    one_per_floor boolean NOT NULL DEFAULT true UNIQUE CHECK (one_per_floor),
    CHECK (power_state = 'on' OR load_percent = 0)
);

CREATE TABLE sectors (
    sector_id   text PRIMARY KEY,
    pdu_id      text NOT NULL REFERENCES pdus (pdu_id),
    name        text NOT NULL UNIQUE,
    power_state text NOT NULL DEFAULT 'on' CHECK (power_state IN ('on', 'off')),
    priority    integer NOT NULL DEFAULT 2 CHECK (priority BETWEEN 1 AND 3),
    load_kw     integer NOT NULL DEFAULT 10 CHECK (load_kw >= 0)
);

CREATE TABLE devices (
    device_id   text PRIMARY KEY,
    label       text NOT NULL,
    device_type text NOT NULL CHECK (device_type IN (
        'server', 'camera', 'desktop', 'gate', 'air-handler', 'coolant-pump'
    )),
    sector_id   text NOT NULL REFERENCES sectors (sector_id) ON DELETE RESTRICT,
    power_state text NOT NULL DEFAULT 'on' CHECK (power_state IN ('on', 'off'))
);

CREATE TABLE power_feed (
    only_row   boolean PRIMARY KEY DEFAULT true CHECK (only_row),
    source     text NOT NULL DEFAULT 'mains' CHECK (source IN ('mains', 'generator', 'none')),
    shed_level integer NOT NULL DEFAULT 3 CHECK (shed_level BETWEEN 1 AND 3)
);
```

### Who has power right now

Worked out by a view, never stored, so it can never disagree with the switches.

```sql
CREATE VIEW device_power AS
SELECT d.device_id,
       d.label,
       s.name AS sector,
       d.power_state = 'on'
         AND s.power_state = 'on'
         AND p.power_state = 'on'
         AND (f.source = 'mains'
              OR (f.source = 'generator' AND s.priority <= f.shed_level)) AS has_power
FROM devices d
JOIN sectors s ON s.sector_id = d.sector_id
JOIN pdus p ON p.pdu_id = s.pdu_id
CROSS JOIN power_feed f;
```

The game reads `has_power` to decide which devices glow and which go dark.

### Example data

```sql
INSERT INTO power_feed DEFAULT VALUES;

INSERT INTO pdus (pdu_id, label) VALUES ('pdu-main', 'Ground Floor Main');

INSERT INTO sectors (sector_id, pdu_id, name, priority, load_kw) VALUES
('sec-intake',  'pdu-main', 'Intake Hall',   3, 15),
('sec-servers', 'pdu-main', 'Server Bay',    1, 60),
('sec-cooling', 'pdu-main', 'Cooling Plant', 2, 30);

INSERT INTO devices (device_id, label, device_type, sector_id) VALUES
('cam-lobby-01',       'Lobby East',         'camera',       'sec-intake'),
('gate-main',          'Main Gate',          'gate',         'sec-intake'),
('desk-01',            'Intake Desk',        'desktop',      'sec-intake'),
('srv-intake',         'Intake Block',       'server',       'sec-servers'),
('srv-core-01',        'Core Node 1',        'server',       'sec-servers'),
('cam-bay-n',          'Server Bay North',   'camera',       'sec-servers'),
('server-air-handler', 'Server Air Handler', 'air-handler',  'sec-cooling'),
('coolant-pump-01',    'Coolant Loop A',     'coolant-pump', 'sec-cooling');
```

## Example queries

Every sector and its state:

```sql
SELECT name, power_state, priority
FROM sectors;
```

What goes dark if a sector is switched off:

```sql
SELECT d.label, d.device_type
FROM devices d
JOIN sectors s ON s.sector_id = d.sector_id
WHERE s.name = 'Server Bay';
```

Devices per sector:

```sql
SELECT s.name, COUNT(d.device_id) AS devices
FROM sectors s
LEFT JOIN devices d ON d.sector_id = s.sector_id
GROUP BY s.name;
```

Switch off one sector:

```sql
UPDATE sectors
SET power_state = 'off'
WHERE sector_id = 'sec-servers';
```

Devices without power:

```sql
SELECT label
FROM device_power
WHERE has_power = false;
```

## How every asset plugs in

`devices` is the backbone of each floor database. Each powered asset uses its own ID as a foreign key to `devices`, so it gets a sector and power from one rule.

| Asset table | Primary key is a `device_id` | Extra links |
|---|---|---|
| `cameras` | yes | `watches_sector_id` → sector it looks into |
| `servers` | yes | cooled through its sector |
| `cooling_units` | yes | `cools_sector_id` → sector it cools |
| `desktops` | yes | `sub_mission_id` → `sub_missions` |
| `alarms` | no | `device_id` → device it watches |
| `vents` | no | `from_sector_id`, `to_sector_id`, `air_handler_id` |

## Open questions

- How long before a switched-off sector is switched back on by the game?
