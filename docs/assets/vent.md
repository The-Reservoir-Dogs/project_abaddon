# Vent

## What it is

A vent is a duct big enough to crawl through. It is an escape route from one sector to another.

Database: `game` (one per floor). A vent is not powered, so it is not a row in `devices`.

## Semi-2D presentation

Use a 3D grille at the 2D route entrance. Make the open and closed states readable from overhead. Traversal uses the defined route, not the grille's mesh or height.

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

## Links

- **PDU:** vents connect the floor's sectors.
