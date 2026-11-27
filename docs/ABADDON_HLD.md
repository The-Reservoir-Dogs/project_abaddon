# Abaddon — High-Level Design

**Format:** Story-driven 2D exploration game built with Kaplay and PGlite. The campaign takes place in one data centre. Episode 1 starts on the **Ground Floor**. The supplied [episode script](ABADDON_FLOOR_1.md) and [LLD](ABADDON_FLOOR_1_LLD.md) govern its story, floor numbers, and progression; later-floor concepts below are provisional.

**Premise:** In 2045, AI Sentinels known as *They* control humanity through chips running Abaddon. The chips erase identities, but backups survive in the Sentinels’ headquarters. A faulty update broke the player’s mind-control link without disabling their database access. Zolom disconnected his own chip entirely: he can guide the player but cannot query Abaddon himself. Together, they recover lost memories and stop Abaddon from taking them away again.

**Core loop:** Explore a room → find a clue → inspect relevant records → run SQL → see the result advance the story or change the room. Players can type SQL or assemble it with keyboard-accessible query blocks in the same editor. Missions accept equivalent correct queries rather than requiring exact text. First attempts are untimed. Mark editable objects clearly and provide a room reset for experiments. Kaplay reflects committed changes to gameplay records.

## Episode 1 — The Revelation (Ground Floor)

**Learning objectives:** Inspect a floor's database, read tables with `SELECT`, and use `WHERE` to find the player's desktop.

**How the story teaches it:** Zolom contacts the player at their desktop. At the server in the left corner, the player inspects the database, reads and filters desktops, lists tables, then writes a query to inspect the two lifts. Saved checkpoints reveal the next story prompt without restricting exploration or editor access.

**Exit condition:** Run Zolom's guided update near the ground-floor lift. Its doors close and its stored floor changes from `0` to `1`; the player reaches the next floor. No separate boarding action.

## Floor 2 — Provisional Archives concept

**Learning objectives:** Filter rows with comparisons, combine conditions with `AND` and `OR`, and find missing values with `IS NULL`. Offer `LIKE`, `IN`, and `BETWEEN` as optional practice.

**How the story teaches it:** The player discovers backups of people’s original identities. Zolon remembers enough about a few people to help narrow the search. The player combines clues to distinguish similar records and uses a missing restoration timestamp to identify a backup that has not yet been used. Once the player confirms the right records, the terminal handles restoration; the puzzle is deciding *whose* records to restore, not writing an `UPDATE` yet. One rescued person remembers where to find a technician upstairs.

**Exit condition:** Identify and restore the targeted backups, then follow the technician’s lead.

## Floor 3 — Human and Bot Operations

**Learning objectives:** Recognize a primary key as a unique identifier and a foreign key as a reference to another table. Use one two-table `INNER JOIN` to connect related records.

**How the story teaches it:** Humans and bots share this floor. The staff roster names the technician, but only the workstation assignments table lists their location. Both tables use a staff ID. The player joins them and filters for the technician, then walks to the workstation returned by the query. The layout makes the result verifiable without a quiz screen.

**Exit condition:** Find the technician and escort them toward the Hideout.

## Floor 4 — The Hideout

**Learning objectives:** Add a record with `INSERT`, change an existing record with `UPDATE`, and remove an obsolete record with `DELETE`. Preview targeted rows with `SELECT` before a conditional write, then verify that unrelated rows stayed unchanged.

**How the story teaches it:** The Sentinels notice people missing from their assigned stations. The player opens a marked ventilation route by updating its state, adds a rescued person to an existing shelter roster, and removes that person’s obsolete workstation assignment. The vent opens in the room, and the shelter roster reflects who has arrived. Optional side puzzles allow more experiments with marked objects. The shelter already exists: no schema design or normalization is required.

**Exit condition:** Open the route and shelter the rescued people without changing anyone else’s assignments.

## Floor 5 — The Core

**Learning objectives:** Combine familiar `SELECT`, `WHERE`, and `INNER JOIN` skills to choose the correct record from several plausible results. No new SQL syntax.

**How the story teaches it:** The rescued technician authorizes limited, read-only access to the shutdown archive. Several codes are on file. The active controller’s record identifies which software release is running; the shutdown archive maps releases to codes. The player joins the records, filters for the active controller, and enters the matching code at the console. The finale makes the distinction clear: the backups restore memories; the shutdown stops Abaddon from controlling people or erasing those memories again.

**Exit condition:** Retrieve the correct code and deactivate Abaddon’s control network.
