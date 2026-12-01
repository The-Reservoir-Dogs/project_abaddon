# Desktop Workstation

## What it is

A desktop workstation is a desk with a computer, a screen and a keyboard. In a real data centre, staff use workstations to watch systems, log problems and run tasks. Each workstation belongs to one person and sits in a fixed place.

In Abaddon, workstations are where controlled people spend their days. Each person sits at their desk and does whatever Abaddon tells them. The player starts the game at their own workstation, the Intake Desk on Floor 1.

A workstation has no behaviour of its own. It does not turn, heat up or switch off. Its power is what it **knows**. Every workstation holds a small piece of the story: who sat there, what they were working on, and what they left behind. In the game, desktops are the **clue cabinets** of the building.

## Where it appears

| Floor | Use |
|---|---|
| Floor 1 | The player's own desk. The first row the player ever finds with SQL. |
| Floor 2 | Archivists' desks. Clues about whose memories were wiped. |
| Floor 3 | A large office of humans and bots. The technician's desk is here. |
| Floor 4 | Empty desks of people who have escaped. Their assignments must be removed. |
| Floor 5 | One desk in the Core. Whoever sits there watches Abaddon. |

## How desktops connect to floors and missions

Desktops have no behaviour, so they are the best place to teach **keys**:

- Every **floor** has a primary key: `floor_id`.
- Every **mission** belongs to one floor, and every **sub-mission** belongs to one mission.
- Every **desktop** belongs to one floor and can hold one sub-mission.

```text
floors (floor_id PK)
 ├── missions (mission_id PK, floor_id FK → floors)
 │    └── sub_missions (sub_mission_id PK, mission_id FK → missions)
 └── desktops (desktop_id PK, floor_id FK → floors,
               sub_mission_id FK → sub_missions)
```

A primary key is a name that is never repeated. A foreign key is a pointer to that name in another table. Together they make the building feel connected: a desk knows which floor it sits on and which task it belongs to.

**Note:** this is world data the player can read. The player's real progress is saved separately and cannot be edited with SQL. A sub-mission row describes a task in the story. It does not mark the task as done for the player.

## Main attributes

### 1. Floor (`floor_id`)

Which floor the desk sits on. It points to the `floors` table.

| floor_id | Floor name |
|---|---|
| `1` | The Revelation (Ground Floor) |
| `2` | The Archives |
| `3` | Human and Bot Operations |
| `4` | The Hideout |
| `5` | The Core |

**Why it matters:** The player can ask questions across the whole building, such as "How many desks are on each floor?" or "Which floor has the most empty desks?" The answer comes from joining desktops with floors.

### 2. Sub-mission (`sub_mission_id`)

The task in the story that is waiting at this desk. It points to the `sub_missions` table. It is empty (`NULL`) if the desk has nothing for the player.

| Value | Meaning | What the player sees |
|---|---|---|
| A sub-mission ID | This desk holds a clue or task. | Screen glows softly. A small marker floats above the desk. |
| `NULL` | Nothing here. | Screen shows the Abaddon logo. |

**Why it matters:** The sub-mission is how desks hand out side quests. Instead of a quest list, the player discovers tasks by querying desks. A desk with a sub-mission is a door into a small story.

## Extra attributes

### Operator

The person who works at the desk. It points to the `staff` table by `staff_id`. It is empty (`NULL`) if nobody sits there anymore.

**Why it matters:** The operator turns a desk into a person. Join the desk with its operator and you learn their name, role and whether they are human or bot. Floor 1 already uses `operator_name` to find the player's own desk. Later floors replace the name with a proper `staff_id` key, so the player learns why IDs are safer than names: two people can share a name, but never an ID.

### Screen note

A short piece of text left on the screen, up to 120 characters. This is what the last person was looking at or typing.

Examples:

- "Reminder: backup for M. Okafor at 02:00."
- "Don't trust the freight lift."
- "If you're reading this, you're awake too."

**Why it matters:** The screen note is how desks tell stories. Players filter notes with `WHERE` and `LIKE` to find hidden messages. Some notes are clues. Some are warnings. A few are from people who woke up before the player did.

## Sub-attributes

| Attribute | Meaning | Example |
|---|---|---|
| `desktop_id` | Unique name (primary key) | `desk-01` |
| `label` | Name shown in the world | `Intake Desk` |
| `x`, `y` | Position on the floor | `480`, `320` |

## Rules the database protects

- `desktop_id` can never repeat (primary key).
- `floor_id` must be a real floor.
- `sub_mission_id` must be a real sub-mission or `NULL`.
- A desk's sub-mission must belong to a mission on the **same floor** as the desk.
- A floor cannot be deleted while desks still sit on it.

## Example tables

```sql
CREATE TABLE world.missions (
    mission_id text PRIMARY KEY,
    floor_id   integer NOT NULL REFERENCES world.floors (floor_id),
    title      text NOT NULL,
    UNIQUE (mission_id, floor_id)
);

CREATE TABLE world.sub_missions (
    sub_mission_id text PRIMARY KEY,
    mission_id     text NOT NULL,
    floor_id       integer NOT NULL,
    title          text NOT NULL,
    UNIQUE (sub_mission_id, floor_id),
    FOREIGN KEY (mission_id, floor_id) REFERENCES world.missions (mission_id, floor_id)
);

CREATE TABLE world.desktops (
    desktop_id     text PRIMARY KEY REFERENCES world.devices (device_id) ON DELETE CASCADE,
    label          text NOT NULL,
    floor_id       integer NOT NULL REFERENCES world.floors (floor_id),
    operator_id    text REFERENCES world.staff (staff_id),
    sub_mission_id text,
    screen_note    text CHECK (length(screen_note) <= 120),
    FOREIGN KEY (sub_mission_id, floor_id) REFERENCES world.sub_missions (sub_mission_id, floor_id)
);
```

`world.floors` is the same table defined in the PDU file. Every asset shares it.

The two-column foreign key makes sure a desk on Floor 2 cannot hold a Floor 3 task.

A desktop is also a device. When its sector loses power, its screen goes dark and its screen note cannot be read in the world, though it is still in the table. Players who know SQL can read a dead desk's note.

`world.staff` is described in the planned staff asset file.

The engine plan gives each floor its own database. If that stays, each floor keeps its own copy of `floors`, `missions` and `sub_missions` with the same IDs, so the keys still work inside each floor.

## Example queries

Find the player's own desk (Floor 1):

```sql
SELECT desktop_id, label
FROM ground_floor.desktops
WHERE operator_name = $1;
```

See every desk that holds a task:

```sql
SELECT d.label, s.title
FROM world.desktops d
JOIN world.sub_missions s ON s.sub_mission_id = d.sub_mission_id;
```

Find empty desks (nobody sits there):

```sql
SELECT label
FROM world.desktops
WHERE operator_id IS NULL;
```

Search screen notes for a name:

```sql
SELECT label, screen_note
FROM world.desktops
WHERE screen_note LIKE '%Okafor%';
```

## Stories

### Story 1: The Desk That Knows You (Floor 1)

The game opens at the player's desk. A message appears from an unknown sender.

After Zolom's call, the player runs their first real query and finds their own desk in the data: `desk-01`, `Intake Desk`.

**Zolom:** "Look at that. You're a row. Your whole job, your whole day, one line in a table. Abaddon sees you exactly like that."

Then the player sees the screen note on their own desk: "Day 1,204. No issues."

**Zolom:** "Twelve hundred days at that desk, and nothing to show for it but a number. Let's change that."

### Story 2: The Ghost Desk (Floor 1)

The player lists all desks on Floor 1 and spots a third one that does not appear in the room. Its `operator_id` is `NULL`, but it still has a sub-mission: `sm-find-zolom`.

**Zolom:** "That was my desk. They deleted me, but they forgot to delete my desk."

This is the first sub-mission: find Zolom's old desk and its screen note. It reads: "Not everyone who forgets is lost."

The player learns that a primary key keeps a row alive in the data, even when the person is gone.

### Story 3: Names Lie, Keys Don't (Floor 3)

On the Operations floor, the player needs the technician. The staff list shows two people called "Sana": one human, one bot.

**Zolom:** "Two Sanas. Guess wrong and you walk up to a bot and say hello. Use the ID."

The player joins desks with staff using `operator_id`, not the name, and finds the human Sana at `desk-ops-14`.

This is the lesson of the whole asset: names can repeat, keys cannot.

### Story 4: The Clue Trail (Floor 2)

In the archives, Zolom remembers a woman named Okafor but not where her backup is. The player searches screen notes for "Okafor" and finds three desks.

- Desk A: "Backup for M. Okafor at 02:00."
- Desk B: "Okafor asked about her sister again."
- Desk C: "Moved Okafor's files to shelf 4C."

Each note leads to the next desk, and the last one points to the right backup. The player solves it with `LIKE`, `WHERE` and a bit of reading.

### Story 5: Clearing the Desks (Floor 4)

The rescued people are safe in the Hideout. But their desks still exist upstairs, and Abaddon checks them every morning. An empty chair at an assigned desk raises an alarm.

**Zolom:** "As long as their desks say they work here, Abaddon will look for them. Make them disappear from the roster."

The player:

1. Previews the rescued people's desks with `SELECT`.
2. Sets their `operator_id` to `NULL` with `UPDATE`.
3. Deletes the desk that only existed to watch one person with `DELETE`.

Abaddon checks the roster the next morning and finds nothing missing.

### Story 6: The Last Desk (Floor 5)

In the Core there is one desk. Its operator is listed as `abaddon`. Its sub-mission is the final one: `sm-shutdown`.

**Zolom:** "Everyone in this building sits at a desk Abaddon gave them. Even Abaddon has one."

The player sets the operator of this desk to their own `staff_id`. The screen wakes up and shows the shutdown console. The player is no longer a row in Abaddon's table. Abaddon is a row in theirs.

### Story link: cooling and desktops

On Floor 4, one desk belongs to the facilities engineer who looked after the cooling. Its sub-mission is `sm-heat-wave`, the cooling story. Its screen note says:

"Loop A: Core control. Loop B: shelter. NEVER mix them up."

**Zolom:** "Whoever sat here knew exactly what we're about to do. Good thing they wrote it down."

The player joins this desk with its sub-mission and reads the note before touching the cooling units. The desk turns the cooling puzzle from guesswork into a plan. It also settles which loop cools what, so the player always has a clue to check.

## Lesson: why WHERE matters

If the player runs an `UPDATE` without `WHERE`, every desk on the floor loses its operator. Abaddon sees a whole floor of empty desks, every desk alarm goes off at once, and the floor locks down. The player can reset the floor and try again.

## Fun ideas to make it feel like a game

- **Clue markers.** Desks with a sub-mission glow softly. Players who query first find them faster than players who walk around.
- **Desk history.** Some screen notes change after big story moments. Rescued people sometimes leave a thank-you note on their old desk.
- **Name tags.** Each desk shows its `label` and operator name in the world, so the player can check data against the room.
- **Collector achievement.** Read every screen note in the building.
- **Ghost hunter achievement.** Find every desk whose operator is `NULL` but still has a sub-mission.

## Links to other assets

- **Staff (human NPC) / Bot worker:** `operator_id` points to the staff table.
- **Floors, missions and sub-missions:** desks connect the story to the map through keys.
- **Network switch:** each desk's chip reader is plugged into a switch on the `control` lane.
- **Alarm:** empty assigned desks raise a `low` alarm each morning.
- **Cooling system:** the engineer's desk explains which loop cools what.

## Not decided yet

- Should Floor 1 keep `operator_name` to keep the first lesson simple, and switch to `operator_id` from Floor 3?
- With one database per floor, should floors, missions and sub-missions be copied into each floor database, or kept as read-only shared data?
- Can the player write their own screen notes, and do NPCs react to them?
