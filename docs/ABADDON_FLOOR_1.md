# Floor 1 — The Revelation

**Setting:** Ground floor of the Sentinels’ data centre, labelled **Floor 1** in the elevator. Floor 2 houses the Archives.

**Learning objectives:** Read rows with `SELECT`, choose specific columns, and use `WHERE` to find a single row by an exact value. Zolom supplies the discovery queries and the final `UPDATE`; players are not expected to write either from scratch.

## In-game database

Use the `ground_floor` schema inside the Ground Floor’s own PGlite database. Two tables cover this mission:

| Table | One row represents | World connection |
| --- | --- | --- |
| `ground_floor.desktops` | A workstation and its assigned operator | The player’s desk displays the same label as its database record. |
| `ground_floor.elevators` | An elevator and its current floor | After the guided update commits, Three.js plays the lift animation and transitions the player to Floor 2. |

Stable IDs identify objects. `operator_name` is unique in this floor’s workstation roster so the opening `WHERE` puzzle returns one desk. Below, `Riley` is an example player name. When setting up a real run, bind the chosen name when inserting the player’s desk and use the same value for the guided lookup. Keep neighboring workstation names distinct from the chosen name. The editor displays `$1` alongside a read-only “Player name” parameter; it binds the value instead of pasting it into SQL. Players do not need to learn parameter syntax in this mission.

**Setup SQL (not shown to the player):**

```sql
CREATE SCHEMA ground_floor;

CREATE TABLE ground_floor.desktops (
    desktop_id text PRIMARY KEY,
    label text NOT NULL,
    operator_name text NOT NULL UNIQUE
);

CREATE TABLE ground_floor.elevators (
    elevator_id text PRIMARY KEY,
    label text NOT NULL,
    current_floor integer NOT NULL CHECK (current_floor BETWEEN 1 AND 5)
);

INSERT INTO ground_floor.desktops (desktop_id, label, operator_name)
VALUES ('desk-01', 'Intake Desk', 'Riley'),
       ('desk-02', 'Dispatch Desk', 'Mara');

INSERT INTO ground_floor.elevators (elevator_id, label, current_floor)
VALUES ('lift-01', 'Maintenance Lift', 1),
       ('lift-02', 'Freight Lift', 3);
```

Mission queries are read-only until the guided lift command. Keep other object edits out of first-floor progression; use marked, resettable objects for optional experimentation on the write floor. Keep mission progress outside editable world tables. The final command runs only when the player boards the maintenance lift; transition only after the write succeeds and the lift is confirmed on Floor 2.

## Scene 1 — An Unexpected Message

**INT. GROUND FLOOR — INTAKE DESK**

The player is working at their desktop. A message from an unknown sender appears: **“You’re not the only one. Open voice channel?”** The **Run** button opens a built-in voice channel; it does not execute code from the message.

**Zolom:** “Don’t close the channel. My name’s Zolom. That chip doesn’t just clock you in. It runs Abaddon. The Sentinels use it to tell you what to do—and make you forget anything they don’t want you to remember.”

**Zolom:** “You and I got the same faulty update. I disconnected my chip. Yours stopped taking orders, but the building still recognizes it.”

**Zolom:** “I can talk to you from out here, but I can’t see what’s on the inside terminals. There are backups upstairs. If we find them, we can give people back what They took.”

**Player prompt:** **Help Zolom**

## Scene 2 — Read the Ground Floor

**INT. GROUND FLOOR — SERVER TERMINAL**

**Zolom:** “See the server in the left corner? Walk over and open the database editor. Tell me what it’s connected to.”

The player approaches the terminal and selects **Open DB Editor**.

**Zolom:** “SQL is how we ask the database for information. Run this first. It tells us which database we’re talking to—not which tables are in it.”

```sql
SELECT current_database();
```

**Zolom:** “Now let’s check what the floor keeps track of. This next one is a lookup for the table and column names. You won’t need to memorize it.”

```sql
SELECT table_name, column_name
FROM information_schema.columns
WHERE table_schema = 'ground_floor'
ORDER BY table_name, ordinal_position;
```

*The result lists the columns in `desktops` and `elevators`, not their data.*

**Zolom:** “Think of a table like a roster: each row is one entry, and each column tells you something about it. Let’s read the desktop roster. The star means ‘show every column.’”

```sql
SELECT *
FROM ground_floor.desktops;
```

*Both workstations appear.*

**Zolom:** “Now find yours. `WHERE` keeps only rows that match. Your name is already filled in next to the query. And instead of the star, let’s ask for just the desk ID and label.”

```sql
SELECT desktop_id, label
FROM ground_floor.desktops
WHERE operator_name = $1;
```

*With `Riley` bound to `$1`, the result is `desk-01`, `Intake Desk`.*

**Zolom:** “Intake Desk. Same label as the one you were sitting at. So the records match the room. Let’s get just the table names this time and find a way upstairs.”

```sql
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'ground_floor'
  AND table_type = 'BASE TABLE'
ORDER BY table_name;
```

*The result lists `desktops` and `elevators`. The table list is a recap of the earlier column catalog, not a separate discovery gate.*

**Zolom:** “Elevators. Try the same `SELECT *` you used for the desks, but on that table. What columns do you see? Which lift is already here?”

```sql
SELECT *
FROM ground_floor.elevators;
```

*The editor shows `elevator_id`, `label`, and `current_floor`. A nearby sign identifies the Maintenance Lift as `lift-01`; the Freight Lift is on Floor 3.*

**Zolom:** “The sign says `lift-01`. Use `WHERE` to check that lift alone. I need its label and current floor.”

```sql
SELECT label, current_floor
FROM ground_floor.elevators
WHERE elevator_id = 'lift-01';
```

*The result is `Maintenance Lift`, `1`. The player walks to the lift and boards it.*

**Zolom:** “You’ve been reading records so far. This time we’re changing one. I’ve queued the command. See that `WHERE`? It’s the same lift you just checked. Run it when you’re ready. I’ll show you how to write one later.”

```sql
UPDATE ground_floor.elevators
SET current_floor = 2
WHERE elevator_id = 'lift-01';
```

*The doors close. The floor indicator changes from `1` to `2`, and the lift opens onto the Archives. The Freight Lift stays on Floor 3.*

**Zolom:** “You changed a row, and the lift moved. Now let’s find out what else Abaddon has been keeping from you.”

**Exit condition:** Find the Maintenance Lift by ID, board it, and run the guided command to reach Floor 2.
