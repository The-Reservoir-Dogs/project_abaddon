# Server

## What it is

A server is a rack-mounted computer that runs all day. Servers take cold air in from the front (**cold aisle**) and push hot air out the back (**hot aisle**).

Database: `game` (one per floor). Each server is also a row in `devices`, which gives it a sector and power.

## Main attributes

### 1. Temperature

Degrees Celsius.

| Temperature | What the player sees |
|---|---|
| Below 25 °C | Blue lights |
| 25 – 34 °C | Green lights |
| 35 – 44 °C | Orange lights, loud fans |
| 45 °C and above | Red lights flash. Overheating. |

### 2. Aisle (hot / cold)

Which aisle the server's front faces. `cold` is correct. `hot` means it is turned the wrong way and heats up.

## Extra attributes

### Workload

`0` to `100`. More work makes more heat. At 45 °C or more, workload must be `20` or less.

### Role

`chip-control`, `memory-store`, `surveillance`, `scheduling` or `idle`.

## Rules

- Temperature is `10` to `90`.
- Workload is `0` to `100`, and `20` or less when overheating.
- `server_id` must exist in `devices`.

## Table

```sql
CREATE TABLE servers (
    server_id     text PRIMARY KEY REFERENCES devices (device_id) ON DELETE CASCADE,
    role          text NOT NULL CHECK (role IN ('chip-control', 'memory-store', 'surveillance', 'scheduling', 'idle')),
    aisle         text NOT NULL DEFAULT 'cold' CHECK (aisle IN ('hot', 'cold')),
    temperature_c integer NOT NULL DEFAULT 28 CHECK (temperature_c BETWEEN 10 AND 90),
    workload      integer NOT NULL DEFAULT 50 CHECK (workload BETWEEN 0 AND 100),
    CHECK (temperature_c < 45 OR workload <= 20)
);
```

## Example data

```sql
INSERT INTO servers (server_id, role, temperature_c, workload) VALUES
('srv-intake',  'chip-control', 27, 60),
('srv-core-01', 'memory-store', 31, 45);
```

## Example queries

Hottest servers:

```sql
SELECT server_id, temperature_c
FROM servers
ORDER BY temperature_c DESC;
```

Servers facing the wrong way:

```sql
SELECT server_id
FROM servers
WHERE aisle = 'hot';
```

Raise a workload:

```sql
UPDATE servers
SET workload = 95
WHERE server_id = 'srv-intake';
```

## Links

- **PDU:** power comes from the server's sector.
- **Cooling system:** cooling in the same sector keeps servers cool.
- **Alarm:** an overheating server triggers `overheat`.
