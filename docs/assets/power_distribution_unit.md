# Power Distribution Unit (PDU)

## What it is

A PDU splits one power supply into many lines. Each floor has one PDU. The floor is split into **sectors**, and each sector powers the devices inside it.

```text
PDU
├── Sector: Intake Hall   → camera, desktop
├── Sector: Server Bay    → servers, camera
└── Sector: Cooling Plant → cooling units
```

Database: `game` (one per floor).

## Main attributes

### 1. Power state (on / off)

PDU, sector and device each have an on / off switch.

| Switched off | Result |
|---|---|
| Device | Only that device stops. |
| Sector | Every device in the sector stops. |
| PDU | The whole floor goes dark. |

A device has power only when its PDU, its sector and the device itself are all `on`. A device keeps its own setting while its sector is off, and starts again when the sector returns.

### 2. Wiring

Each sector belongs to the PDU. Each device belongs to one sector.

## Rules

- A device must sit in a real sector.
- A sector cannot be deleted while devices sit in it.

## Tables

```sql
CREATE TABLE pdus (
    pdu_id      text PRIMARY KEY,
    label       text NOT NULL,
    power_state text NOT NULL DEFAULT 'on' CHECK (power_state IN ('on', 'off'))
);

CREATE TABLE sectors (
    sector_id   text PRIMARY KEY,
    pdu_id      text NOT NULL REFERENCES pdus (pdu_id),
    name        text NOT NULL UNIQUE,
    power_state text NOT NULL DEFAULT 'on' CHECK (power_state IN ('on', 'off'))
);

CREATE TABLE devices (
    device_id   text PRIMARY KEY,
    label       text NOT NULL,
    device_type text NOT NULL CHECK (device_type IN ('server', 'camera', 'desktop', 'cooling')),
    sector_id   text NOT NULL REFERENCES sectors (sector_id) ON DELETE RESTRICT,
    power_state text NOT NULL DEFAULT 'on' CHECK (power_state IN ('on', 'off'))
);

CREATE VIEW device_power AS
SELECT d.device_id,
       d.label,
       d.power_state = 'on'
         AND s.power_state = 'on'
         AND p.power_state = 'on' AS has_power
FROM devices d
JOIN sectors s ON s.sector_id = d.sector_id
JOIN pdus p ON p.pdu_id = s.pdu_id;
```

## Example data

```sql
INSERT INTO pdus (pdu_id, label) VALUES ('pdu-main', 'Ground Floor Main');

INSERT INTO sectors (sector_id, pdu_id, name) VALUES
('sec-intake',  'pdu-main', 'Intake Hall'),
('sec-servers', 'pdu-main', 'Server Bay'),
('sec-cooling', 'pdu-main', 'Cooling Plant');

INSERT INTO devices (device_id, label, device_type, sector_id) VALUES
('cam-lobby-01',    'Lobby East',     'camera',  'sec-intake'),
('desk-01',         'Intake Desk',    'desktop', 'sec-intake'),
('srv-intake',      'Intake Block',   'server',  'sec-servers'),
('srv-core-01',     'Core Node 1',    'server',  'sec-servers'),
('coolant-pump-01', 'Coolant Loop A', 'cooling', 'sec-cooling');
```

## Example queries

What goes dark if a sector is switched off:

```sql
SELECT d.label
FROM devices d
JOIN sectors s ON s.sector_id = d.sector_id
WHERE s.name = 'Server Bay';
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

## Links

- Server, camera, desktop and cooling use their ID as a foreign key to `devices`.
- When a floor loses mains power, its power backup takes over. See [generator.md](generator.md).
