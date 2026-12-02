# Vent

## What it is

A vent is a duct big enough to crawl through. It is an escape route from one sector to another.

Database: `game` (one per floor). A vent is not powered, so it is not a row in `devices`.

## Main attributes

### 1. State (open / closed)

| Value | What the player sees |
|---|---|
| `open` | Grille open. The player can pass. |
| `closed` | Grille shut. No way through. |

### 2. Route

`from_sector_id` and `to_sector_id`: the two sectors the vent connects.

## Rules

- A vent cannot lead back to its own sector.
- Only one vent per pair of sectors in each direction.

## Table

```sql
CREATE TABLE vents (
    vent_id        text PRIMARY KEY,
    from_sector_id text NOT NULL REFERENCES sectors (sector_id),
    to_sector_id   text NOT NULL REFERENCES sectors (sector_id),
    state          text NOT NULL DEFAULT 'closed' CHECK (state IN ('open', 'closed')),
    CHECK (from_sector_id <> to_sector_id),
    UNIQUE (from_sector_id, to_sector_id)
);
```

## Example data

```sql
INSERT INTO vents (vent_id, from_sector_id, to_sector_id) VALUES
('vent-01', 'sec-cooling', 'sec-servers'),
('vent-02', 'sec-cooling', 'sec-intake');
```

## Example queries

Where each vent leads:

```sql
SELECT v.vent_id, f.name AS from_sector, t.name AS to_sector, v.state
FROM vents v
JOIN sectors f ON f.sector_id = v.from_sector_id
JOIN sectors t ON t.sector_id = v.to_sector_id;
```

Open one vent:

```sql
UPDATE vents
SET state = 'open'
WHERE vent_id = 'vent-02';
```

## Links

- **PDU:** vents connect the floor's sectors.
