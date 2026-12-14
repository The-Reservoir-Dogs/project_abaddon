# Floor 2 — Release the Humans

**Setting:** Bots and humans work side by side. Some workers are bots in disguise.

**Module:** 2 — Joining Tables

## Tables

```sql
CREATE TABLE chips (
    chip_id   text PRIMARY KEY,
    chip_type text NOT NULL CHECK (chip_type IN ('neural-link', 'synth-core')),
    status    text NOT NULL CHECK (status IN ('active', 'inactive'))
);

CREATE TABLE workers (
    worker_id text PRIMARY KEY,
    full_name text NOT NULL,
    expertise text NOT NULL,
    chip_id   text NOT NULL UNIQUE REFERENCES chips (chip_id)
);
```

Humans carry `neural-link` chips. Bots run on `synth-core`.

## Scenes

### 1. Humans or bots

| Step | What happens | SQL purpose |
|---|---|---|
| 1 | Mira asks the player to read both tables. They share `chip_id`. | Primary and foreign keys |
| 2 | Join the tables to see every worker's chip type | `INNER JOIN` with `WHERE` |
| 3 | Release only the humans with active `neural-link` chips | `UPDATE` using the join result |

### 2. The hidden bots

The alarm sounds again, and bots that aren't in the workers table start moving toward the player.

| Step | What happens | SQL purpose |
|---|---|---|
| 1 | Find chips with no worker attached | `RIGHT JOIN` and `IS NULL` |
| 2 | Deactivate those bots | `UPDATE … WHERE` |
| 3 | Confirm that every chip and worker is accounted for | `FULL JOIN` |
| 4 | Reset the alarm to `normal` | `UPDATE … WHERE` |

### 3. The plan

> **Zolom:** Floor 3 holds the main database, where every chip's software update is stored. We find the release that freed us and send it again to the whole world.

Rico holds off the bots on Floor 1 and Mira guards the ground floor. The player takes a vent route to Floor 3. In the semi-2D view, the vent is an interaction point on the floor plan; using it transitions to the destination rather than adding vertical movement.

## Expected outcome

Every human is released, every bot is deactivated, and the full-join check shows nothing missing.
