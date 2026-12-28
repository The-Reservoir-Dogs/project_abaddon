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

## Links

- Server, camera, desktop and cooling use their ID as a foreign key to `devices`.
- IDs are a short prefix plus a number, such as `pdu1`, `sector1` and `desk1`. PDUs, sectors and devices get the next number when the ID is left out. See [Object IDs](../plan.md#object-ids).
- When a floor loses mains power, its power backup takes over. See [generator.md](generator.md).
