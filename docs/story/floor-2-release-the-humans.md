# Floor 2 — Release the Humans

**Setting:** Bots and humans work side by side. Some workers are bots in disguise.

**Module:** 2 — Joining Tables

## Tables

```sql
CREATE TABLE chips (
    chip_id   text PRIMARY KEY,
    chip_type text NOT NULL CHECK (chip_type IN ('neural-link', 'synth-core')),
    firmware  text NOT NULL,
    status    text NOT NULL CHECK (status IN ('active', 'inactive'))
);

CREATE TABLE workers (
    worker_id text PRIMARY KEY,
    full_name text NOT NULL,
    expertise text NOT NULL,
    zone      text NOT NULL,
    chip_id   text NOT NULL UNIQUE REFERENCES chips (chip_id)
);
```

Humans carry `neural-link` chips. Bots run on `synth-core`.

## Scenes

### 1. Humans or bots

| Step | What happens | SQL purpose |
|---|---|---|
| 1 | Mira explains that bots can pose as workers. The player reads both tables and spots their shared `chip_id`. | Primary and foreign keys |
| 2 | Join the tables to see every worker's chip type | `INNER JOIN` with `WHERE` |
| 3 | Release only the humans with active `neural-link` chips | `UPDATE` using the join result |

### 2. The hidden bots

The alarm sounds again after the humans are released. Mira asks the player to insert dummy records for the released workers, then deal with bots that aren't in the workers table and are moving toward the player.

| Step | What happens | SQL purpose |
|---|---|---|
| 1 | Insert dummy worker records to cover the releases | `INSERT` |
| 2 | Find `synth-core` chips with no worker attached | `RIGHT JOIN` and `IS NULL` |
| 3 | Deactivate those bots | `UPDATE … WHERE` |
| 4 | Check both tables for unmatched records and confirm the bots are under control | `FULL JOIN` |
| 5 | Remove the alarm logs before the alarm triggers again, within two minutes | `DELETE … WHERE` |

### 3. The plan

> **Zolom:** Floor 3 holds the main database, where every chip's software update is stored. We find the vulnerable release that freed us and put its script in the next release for the whole world.

Rico warns that actions on Floor 3 may trigger alarms throughout the data centre. He holds off the bots on Floor 1 and Mira guards the ground floor. The player takes a ladder and vent route to Floor 3. In the semi-2D view, the vent is an interaction point on the floor plan; using it transitions to the destination rather than adding vertical movement.

## Expected outcome

The identified humans on this floor are released, the identified bots are under control, and the full-join check accounts for unmatched records. The group has a plan to free humanity worldwide.
