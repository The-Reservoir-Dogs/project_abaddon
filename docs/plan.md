# Episode 1 plan: The Revelation (Ground Floor)

Branch: `feat/episode-1-revelation` from `origin/main` (`52bdceb`). Pull requests go from `srimanh/project_abaddon` into `The-Reservoir-Dogs/project_abaddon:main`.

## Goal

Rebuild the Ground Floor with the new world assets, the new characters and the object rules from the asset specs. The player still plays the Episode 1 story from start to finish:

**Zolom contacts the player at their desk → they find the server → read the floor database → find their own desk → find the lift by query → run a guided `UPDATE` → ride to Floor 1.**

## 0. Sources this plan is built on

Read these before changing anything. They override the prototype code.

| Source                                                                                                      | What it gives us                                                                                                                  | Where it lives in the repo                                                                          |
| ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| [#45 World asset docs](https://github.com/The-Reservoir-Dogs/project_abaddon/pull/45)                       | Attributes, rules and SQL table for each data-centre object, and how the objects affect each other                                | `docs/assets/*.md`                                                                                  |
| [#47 Curriculum and story](https://github.com/The-Reservoir-Dogs/project_abaddon/pull/47)                   | Four SQL modules (one per floor) and the story for each floor                                                                     | `docs/curriculum/SQL_CURRICULUM.md`, `docs/story/README.md`, `docs/story/floor-0-the-revelation.md` |
| [#50 Sci-fi world assets](https://github.com/The-Reservoir-Dogs/project_abaddon/pull/50)                    | 42 models in the CUBE Sci-Fi Interiors style, each with a `.glb` and a `.png` preview, plus a reference image of the Ground Floor | `assets/<id>/<id>.glb`, `assets/ground-floor-replica.png`                                           |
| [#53 Story characters](https://github.com/The-Reservoir-Dogs/project_abaddon/pull/53)                       | Rigged characters with `Idle`, `Walk` and `Run` animation clips                                                                   | `public/assets/characters/<name>/<name>.glb`                                                        |
| [#49 Story from the game script](https://github.com/The-Reservoir-Dogs/project_abaddon/pull/49)             | The full game script by Abraham Jeron, and the floor story docs updated to match it                                               | `docs/story/script.md`, `docs/story/floor-*.md`                                                     |
| [#51 Database boundaries and portable saves](https://github.com/The-Reservoir-Dogs/project_abaddon/pull/51) | The three databases, per-floor asset and placement tables, and save export and import                                             | `.agents/skills/abaddon-engine/SKILL.md`, `README.md`, `docs/`                                      |
| Engine rules                                                                                                | Databases, placement tables, the renderer contract, the third-person view and test rules                                          | `.agents/skills/abaddon-engine/SKILL.md`                                                            |
| Issues #17, #19, #30, #37                                                                                   | The merged baseline, the floor database, the view (#30, now third-person) and the mission flow                                    | GitHub                                                                                              |

### 0.1 Story (from #47)

In 2045, AI Sentinels called **They** control humanity through bio-chips that run an operating system called **Abaddon**. The game takes place inside their headquarters, a data centre. A faulty update freed **Zolom** and the player. Zolom has no access to the databases, but the player does. Zolom speaks to the player through the chip and teaches SQL floor by floor.

| Floor | Episode            | Module                         | Weight |
| ----- | ------------------ | ------------------------------ | -----: |
| 0     | The Revelation     | 0: Reading Data                |    16% |
| 1     | The Release        | 1: Filtering and Changing Data |    24% |
| 2     | Release the Humans | 2: Joining Tables              |    28% |
| 3     | The Final Release  | 3: Applied SQL                 |    32% |

### 0.1.1 Episode 1 in the script (`docs/story/script.md`, #49)

| Scene             | What the script says                                                                                                                                                                                                                                                                                                                                                                              | How the game does it                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 1. Contact        | The player is working at their desktop. An anonymous message asks them to run a script, and they click **Run**. Zolom makes contact.                                                                                                                                                                                                                                                              | Beats 1 and 2. Dialogue is a subtitle at the bottom of the screen.   |
| 1. Zolom's speech | "Hey, don't panic. I hacked your system. Listen carefully. The entire world is controlled by They, through the chip you carry. I got rid of that chip through an update that had a vulnerability. Only you and I received it. I hacked this data centre's external database to fetch your data, but I cannot access any database inside this data centre. Could you help me bring humanity back?" | Beat 2. The player clicks **Help Zolom**.                            |
| 2. Find a server  | "Great! Let's first inspect the database in your place. Can you find any server here?" The player walks to the **left corner** of the Ground Floor, sees **Open DB Editor** and opens the editor.                                                                                                                                                                                                 | Beat 3. The server sits in the left corner of the new layout.        |
| 2. The editor     | Zolom explains the editor and that the database speaks SQL. He gives a query to find what the console is connected to, because he can't see the schema. It returns the floor's tables and columns.                                                                                                                                                                                                | Beat 4 (Module 0.1)                                                  |
| 2. Desktops       | "This one database manages the whole floor. Let's list all the desktop workstations." (`SELECT * FROM desktops`)                                                                                                                                                                                                                                                                                  | Beat 5 (0.2)                                                         |
| 2. Your desk      | "Let's find your desktop alone. For that, we need a `WHERE` clause."                                                                                                                                                                                                                                                                                                                              | Beat 6 (0.3)                                                         |
| 2. Tables         | "Let's explore more about this floor." The player lists every table, and Zolom spots the elevators table.                                                                                                                                                                                                                                                                                         | Beat 7 (0.1)                                                         |
| 2. Elevators      | "I found an elevator table. Could you query it and find all its columns?" The player writes this query alone. There are two lifts, one on the third floor and one on the ground floor.                                                                                                                                                                                                            | Beat 8 (0.4)                                                         |
| 2. The lift       | "Go near the elevator and run this command, which I'll explain later." The command changes the lift's door from `open` to `closed` and its floor from `0` to `1`.                                                                                                                                                                                                                                 | Beats 9 and 10                                                       |

Notes from the script:

- The script calls the Sentinels both **Apollyon** (synopsis) and **They** (dialogue). The game uses **They** in dialogue, as in `docs/story/README.md`.
- The script says "first floor" while the player is still on the Ground Floor. The game always says **Ground Floor** for floor 0.
- Database names in the script are provisional (#49). The game uses the floor database `ground-floor` with schema `ground_floor`.

### 0.1.2 What comes next (Episode 2, `floor-1-the-release.md`)

Episode 1 must hand over cleanly to Floor 1. There, the player inspects the `second_floor` and `backup` data, reads `workers`, filters the C++ and CUDA experts, uses `DISTINCT` on `activation_status`, and releases Rico, Mira, Sargon and Karen with `UPDATE … WHERE`. An alarm then needs `INSERT`, `UPDATE` and `DELETE` within one minute. Nothing in Episode 1 may introduce those people or tables early.

### 0.2 Module 0 sub-concepts (what Episode 1 must teach)

| Sub-concept                                   |   % |
| --------------------------------------------- | --: |
| 0.1 Inspecting a database: tables and columns |   4 |
| 0.2 `SELECT *` and `FROM`                     |   4 |
| 0.3 Choosing columns and `WHERE =`            |   4 |
| 0.4 Reading a new table independently         |   4 |

Expected outcome: the player can list a database's tables and columns, read a table, and find one row by an exact value. `UPDATE` appears only as a guided preview of Module 1 and is not graded.

### 0.3 Object rules (from #45)

Every object has attributes and rules, enforced as `CHECK` constraints and foreign keys. These are what make objects react on screen.

| Object         | Table                     | Attributes                                                      | Rules                                                            | What the player sees                                      |
| -------------- | ------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------- |
| Desktop        | `desktops`, `missions`    | `operator_name UNIQUE`, `mission_id`                            | `desktop_id` must exist in `devices`                             | The operator's name on the desk                           |
| Server         | `servers`                 | `temperature_c` 10–90, `aisle` hot/cold, `workload` 0–100       | At 45 °C or above, workload must be 20 or less                   | Blue/green/orange/red lights and fan noise by temperature |
| PDU and sector | `pdus`, `sectors`         | `power_state` on/off                                            | Every sector has one PDU. A device's power comes from its sector | Lights out in a sector without power                      |
| Device         | `devices`, `device_power` | `device_type`, `sector_id`, `power_state`                       | Shared parent row for servers, desktops, cameras and cooling     | Off devices go dark                                       |
| Cooling unit   | `cooling_units`           | `power_state`, `fan_rpm` 0–3000                                 | `unit_id` must exist in `devices`                                | Fans spin by RPM, servers in the sector cool down         |
| Generator      | `mains`, `power_backups`  | `state` live/cut, `state` standby/running/fault, `fuel_percent` | One backup per floor. No fuel means `fault`                      | Backup kicks in when mains is cut                         |
| Camera         | `cameras`                 | `angle` 0–359                                                   | Linked to a device                                               | The view cone turns                                       |
| Vent           | `vents`                   | `from_sector_id`, `to_sector_id`, `state` open/closed           | The two sectors must differ                                      | Open vents let air and the player through                 |
| Alarm          | `alarms`                  | `trigger_type`, `status` normal/triggered                       | `camera-lost` and `overheat` need a device, others need a sector | Red light and siren when triggered                        |

For Episode 1 only `devices`, `sectors`, `pdus`, `desktops`, `servers` and the lift exist as real tables, because Module 0 only reads data. The other objects come in on the floors that teach them, and on the Ground Floor they are decoration (props) only.

### 0.4 Characters (from #53 and the story)

| Character     | Floor        | Model                                      | Notes                                                                           |
| ------------- | ------------ | ------------------------------------------ | ------------------------------------------------------------------------------- |
| Player        | All          | A #53 rigged model (replaces `hoodie.glb`) | Named `Riley` in `catalog.ts`. Uses the #53 `Idle`, `Walk` and `Run` clips      |
| Zolom         | All          | None                                       | Voice only, through the chip. Dialogue is a bottom subtitle                     |
| Rico, Mira    | Floor 1      | `public/assets/characters/rico`, `mira`    | Released on Floor 1 (Episode 2)                                                 |
| Sargon, Karen | Floor 1      | `public/assets/characters/sargon`, `karen` | Released on Floor 1 (Episode 2)                                                 |
| Apollyon bot  | Later floors | `public/assets/characters/apollyon-bot`    | Not on the Ground Floor                                                         |
| Chipped staff | Ground Floor | #53 rigged models                          | 3–5 workers who wander. Names must match `desktops.operator_name`               |

Decision: the player and the Ground Floor staff use the #53 models, not the old `public/assets/ground-floor/` avatars. Rico, Mira, Sargon and Karen appear by name only from Floor 1, as the story says. #52 (Apollyon Bot and Mira drafts) was closed, so #53 is the source of truth for characters.

All #53 models have `Idle`, `Walk` and `Run` clips. The engine plays `Idle` when a character stands still, `Walk` while it moves, and `Run` above a speed threshold. Movement and collision stay on the floor plane (see 2.5).

### 0.5 World look (from #50)

`assets/ground-floor-replica.png` is the target look for the Ground Floor. Rebuild the floor shell and props from these models instead of `public/assets/ground-floor/`:

| Group     | Assets                                                                                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Floor     | `floor-tile`, `floor-grate`, `floor-hex`, `floor-red`, `floor-medical`, `floor-edge-trim`, `floor-corner`, `floor-ramp`, `stairs-step`                                   |
| Walls     | `wall-outer`, `wall-outer-corner`, `wall-inner`, `wall-half`, `wall-pillar`, `wall-light-panel`, `window-frame`                                                          |
| Doors     | `door-frame`, `door-sliding`, `holo-door-arch`                                                                                                                           |
| Machines  | `server-rack`, `console-terminal`, `desktop-workstation`, `power-distribution-unit`, `cooling-unit`, `generator`, `reactor-core`, `vent`, `surveillance-camera`, `alarm` |
| Furniture | `command-table`, `command-chair`, `crew-locker`, `crew-bed`, `med-bed`, `med-fridge`, `cryo-tube`, `supply-crate`, `storage-tank`                                        |
| Fixtures  | `ceiling-light-panel`, `light-tube`, `cable-tray`, `pipe-run`                                                                                                            |

Move the models the game loads into `public/assets/` so Vite serves them, and keep the source files in `assets/`.

## 1. Status on this branch

### 1.1 Done and tested

| Phase    | Work                                                                                                                                                   | Tests                                                                |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| 1        | Placement tables and migration `006_placements.sql` for desks and lifts. Edited saves upgrade without reseeding.                                       | `tests/integration/placements.spec.ts`                               |
| 2        | Gameplay database (`missions`, `dialogue`, `checkpoints`, `anchors`, `unlocks`). Checkpoints compare results, not SQL text. The player cannot read it. | `tests/integration/gameplay.spec.ts`                                 |
| 3        | Player save database at `idb://abaddon/<saveId>/player`. Old `abaddon-progress` JSON is migrated, and a corrupt save is rejected without changes.      | `tests/integration/player-save.spec.ts`                              |
| 5        | Third-person chase camera (replaces the overhead view). WASD moves relative to the camera, Shift runs, Q/C or the mouse turns. Click locks the pointer.           | `tests/unit/floor-movement.test.ts`, `tests/e2e/exploration.spec.ts` |
| 6 (part) | Migration `008` adds `pdus`, `sectors`, `devices`, `servers`, floor missions and `device_power`. Server attributes reach `world.scene_objects`.        | Integration tests for 008                                            |
| 8 (part) | #53 rigs with their own textures. Chipped Ground Floor staff are dimmed with a red neck chip. The player has its own look.                             | `tests/e2e/exploration.spec.ts`                                      |
| 4 (part) | Staff renamed to desk operators (`007_staff.sql`). Zolom offers a floor reset when a mission anchor is deleted. One full run from the desk to Floor 1. | `tests/integration/staff.spec.ts`, `tests/e2e/episode-1.spec.ts`     |

### 1.2 Still built on the prototype (must be redone)

1. The floor uses the old `public/assets/ground-floor/` models and room plan, not the #50 assets or `ground-floor-replica.png`.
2. The Ground Floor is being redressed as a 2045 data centre. Server visuals do not yet react to every attribute from 008.
3. `desktops` does not reference `devices` and has no `mission_id`, unlike `docs/assets/desktop_workstation.md`.
4. Floor 1 still keeps its rows in `world.objects`. Ground Floor props and staff moved to floor tables in `024_staff_and_props.sql`.
5. Check that every #53 character plays `Idle`, `Walk` and `Run` on the redressed floor.
6. The mission dialogue was written from the old plan. It must be rewritten to follow the script in 0.1.1 (for example, the "external database" line and the server in the left corner).
7. Save export and import from #51 are not built yet.

## 2. Target design

### 2.1 Floor database: `ground-floor` (the player can query it)

There is one database per save, in the same PGlite worker and IndexedDB storage. Asset tables hold IDs and the attributes from `docs/assets/`. Placement tables hold `x, y, width, height, layer` and reference their asset with a real foreign key and `ON DELETE CASCADE`.

| Asset table | Columns (from #45)                                              | Placement table       | Story use                                 |
| ----------- | --------------------------------------------------------------- | --------------------- | ----------------------------------------- |
| `pdus`      | `pdu_id`, `label`, `power_state`                                | none                  | Powers the sectors                        |
| `sectors`   | `sector_id`, `pdu_id`, `name`, `power_state`                    | none                  | One sector per room                       |
| `devices`   | `device_id`, `label`, `device_type`, `sector_id`, `power_state` | `device_placements`   | Parent row for servers and desktops       |
| `servers`   | `server_id → devices`, `aisle`, `temperature_c`, `workload`     | via `devices`         | Database terminal that opens the editor   |
| `desktops`  | `desktop_id → devices`, `operator_name UNIQUE`, `mission_id`    | via `devices`         | Player's desk, the `WHERE` lesson         |
| `missions`  | `mission_id`, `title`, `mission_type`, `parent_mission_id`      | none                  | Desk work shown in the desktop table      |
| `elevators` | `elevator_id`, `label`, `door_state`, `current_floor`           | `elevator_placements` | Lift found by query, the guided `UPDATE`  |
| `staff`     | `staff_id`, `name`, `job`, `avatar`, `behavior`                 | `staff_placements`    | Chipped workers who wander                |
| `props`     | `prop_id`, `kind`, `asset_key`, `label`, `solid`, `cta_key`     | `prop_placements`     | Player, server, racks and wall board      |

#### Object IDs

Primary keys are `text`: a short lowercase prefix plus a number, with no dash or leading zero, so they are quick to type in SQL. The ID says what the object is. Names such as `Nora` belong in `name` or `label`, never in the ID.

| Table                              | Seeded IDs                                     | Generated when the ID is left out |
| ---------------------------------- | ---------------------------------------------- | --------------------------------- |
| `ground_floor.staff`               | `npc1`–`npc5`                                  | `npc6`, `npc7`, …                 |
| `ground_floor.props`               | `server1`, `rack1`–`rack6`, `board1`, `player` | `obj1`, `obj2`, …                 |
| `ground_floor.elevators`           | `lift1`                                        | `lift2`, …                        |
| `ground_floor.devices`             | `server1`, `rack1`–`rack6`, `desk1`–`desk6`    | `dev1`, `dev2`, …                 |
| `ground_floor.sectors`             | `sector1`–`sector3`                            | `sector4`, …                      |
| `ground_floor.pdus`                | `pdu1`                                         | `pdu2`, …                         |
| `ground_floor.desktops`, `servers` | Same ID as their `devices` row                 | None, the ID is required          |

- The default is `world.next_id()`: the highest number in use for that prefix, plus one. Deleting the highest row frees its number.
- `player` has no number because a floor has only one. Mission IDs stay readable, such as `list-desktops`.
- New asset tables follow the same pattern, or reuse the `devices` ID when they reference it.
- Migrations before `022`, and the seeds they load, still use the old IDs (`desk-01`, `mara`). `023_short_ids.sql` renames them in existing saves, so keep the old IDs in those files. New floors start from `authored.sql`, which uses the new IDs.
- Placement tables reuse the asset's ID. To add a staff member or prop, insert the asset row, then its placement; it appears once it has one.
- Floor 1 has `player` and `sign1` in `world.objects`, and uses the same `obj` default.

#### Rules

- The floor `missions` table holds the operators' desk work from the desktop spec. It is not the private gameplay table in 2.2.
- `world.scene_objects` keeps its column names and stays the renderer's only input. It joins placements to asset rows and adds the visual state the rules produce, such as a server's light colour.
- Player SQL is limited to `SELECT`, `INSERT`, `UPDATE` and `DELETE` on these tables, through `src/db/sql-policy.ts`, with bounded run time and output.

### 2.2 Gameplay database (shipped with the game, the player cannot query it)

| Table         | Holds                                                                                         |
| ------------- | --------------------------------------------------------------------------------------------- |
| `missions`    | `mission_id`, `title`, `mission_type main/sub`, `parent_mission_id`, `floor_id`, `sort_order` |
| `dialogue`    | `mission_id`, `sort_order`, `speaker`, `text`                                                 |
| `checkpoints` | `mission_id`, `kind result/state/action`, expected SQL, precondition, `suggested_sql`         |
| `anchors`     | `mission_id`, `source`, `asset_id`, the target of the objective and minimap                   |
| `unlocks`     | `mission_id`, `unlocks_mission_id`                                                            |

It is seeded from `src/floors/ground-floor/missions.sql`. Other stores refer to its rows by stable ID, with no foreign keys across databases. The player sees only the active guidance, never the grading criteria.

### 2.3 Player save database (per save, the player cannot query it)

`save_meta` (version, created), `progress` (current floor, completed missions) and `resume` (pending reset). Done in phase 3.

From #51, saves must also be portable:

- **Export Save** and **Import Save** sit outside the SQL editor.
- An export is one versioned `.sql` file with progress and the committed state of every floor. It never includes the gameplay database or database internals.
- Before exporting, finish any writes in progress. An import goes into a new slot by default, and replacing a save needs confirmation. The slot is only usable after validation, migrations and every write succeed.
- A floor reset is separate from import. It restores that floor's authored rows and leaves other floors alone.

### 2.4 Upgrading existing saves

- `006_placements.sql` (done): desk and lift geometry moved into placement tables.
- `007_staff.sql` (done): staff renamed to match desk operators, only where the player has not edited them.
- `008_devices.sql` (done): create `pdus`, `sectors`, `devices` and `servers`. Link every existing desktop and the server to a device row. Keep the player's edits.
- `024_staff_and_props.sql` (done): Ground Floor `world.objects` and `world.npcs` became `props`, `staff` and their placement tables. IDs, positions and player edits are kept.
- Never reseed silently, and never bring back rows the player deleted. Each migration has an upgrade test from an edited save.

### 2.5 Movement and object behaviour

- A third-person chase camera follows the player (`src/engine/canvas.ts`, `src/engine/gamepad.ts`). WASD, the arrow keys, the left stick and the D-pad move relative to the camera. Shift runs. Q/C or the mouse turn the camera. Clicking the world locks the pointer; dragging works when the lock is refused.
- Collision and interaction range are checked on the 2D floor plane against `solid` placements.
- Characters play `Idle`, `Walk` or `Run` based on their speed. Staff wander inside `wander_radius`.
- Object behaviour comes from database rows, not engine code. The renderer reads attributes from `world.scene_objects` and maps them to visuals, for example `temperature_c` to the light colour and `power_state` to lights on or off. The engine has no special cases for one floor.

## 3. Episode 1 beats (Floor 0 story, Module 0)

| #   | Beat                                                 | Anchor                   | Curriculum              | Checkpoint (results or state, never SQL text)                                     |
| --- | ---------------------------------------------------- | ------------------------ | ----------------------- | --------------------------------------------------------------------------------- |
| 1   | Anonymous message, the player presses **Run**        | Player desk              | n/a                     | Action `run-script`                                                               |
| 2   | Zolom makes contact, the player picks **Help Zolom** | Player desk              | n/a                     | Action `help-zolom`                                                               |
| 3   | Zolom asks the player to find a server               | Player desk, then server | n/a                     | The player is in range of the server and opens the editor                         |
| 4   | Zolom asks what the database contains                | Server                   | 0.1 Tables and columns  | The result includes every floor table and column                                  |
| 5   | List every desktop on the floor                      | Server                   | 0.2 `SELECT *` / `FROM` | The result equals the full `desktops` rows                                        |
| 6   | Find the player's own desktop                        | Server                   | 0.3 Columns + `WHERE =` | The result is exactly one row, with the player's `desktop_id`                     |
| 7   | Zolom spots an elevators table                       | Server                   | 0.1 (reinforced)        | The result includes `elevators`                                                   |
| 8   | Read the elevators table with no template            | Server                   | 0.4 Reading a new table | Both lifts, with `door_state` and `current_floor`: one on Floor 3, one on Floor 0 |
| 9   | At the lift, run Zolom's guided `UPDATE`             | Lift                     | Preview of Module 1     | Committed state: `lift1` is `closed`, on floor 1, and the player is in range      |
| 10  | Ride to Floor 1                                      | Lift                     | n/a                     | The floor changes, the save records it and the dialogue closes                    |

Zolom's contact line follows the story: _"Don't panic. I hacked your system. The world is controlled by They, through the chip you carry. An update with a vulnerability freed me, and only you and I received it. I can't access any database inside this data centre. Will you help me bring humanity back?"_

Recovery: if the player deletes their desk, the server or `lift1`, the mission does not advance. Zolom offers a **floor reset** that needs confirmation. It restores the authored rows and leaves other floors alone (done).

## 4. Delivery plan (one PR per phase, test first)

| Phase | PR                                                       | Owning folders                                              | Tests (red first)                                                                                                  | Status  |
| ----- | -------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------- |
| 1     | Placement tables and migration 006                       | `src/floors/ground-floor/`, `src/db/`                       | Integration: new save, upgrade from an edited save, deleting an asset removes its placement                        | Done    |
| 2     | Gameplay database and checkpoints based on results       | `src/floors/ground-floor/`, `src/db/`                       | Integration: equivalent queries pass, partial results fail, the player cannot read the gameplay database           | Done    |
| 3     | Player save database and progress migration              | `src/game/`, `src/db/`                                      | Integration: old JSON progress is migrated, a corrupt save is rejected without changes                             | Done    |
| 5     | Third-person chase camera (issue #30, was overhead)      | `src/engine/`                                               | Unit: camera-relative movement. E2E: no pointer lock                                                               | Done    |
| 6     | Devices, sectors, PDUs and servers from #45 (008)        | `src/floors/ground-floor/`, `src/db/`                       | Integration: `CHECK` rules reject bad rows, upgrade keeps edits, deleting a device removes its server              | Done    |
| 7     | #50 world assets and the replica layout (009)            | `src/floors/ground-floor/`, `src/engine/`, `public/assets/` | Integration: every placement has a known asset key. E2E: the floor loads and every room is reachable               | To do   |
| 8     | #53 characters with Idle, Walk and Run                   | `src/engine/`, `public/assets/characters/`                  | Unit: speed picks the clip. E2E: staff animate while they wander                                                   | Partial |
| 9     | Object visuals driven by attributes                      | `src/engine/`, `src/floors/ground-floor/`                   | Unit: temperature and power map to visuals. E2E: an `UPDATE` to `temperature_c` changes the server lights          | To do   |
| 10    | Save export and import (#51)                             | `src/db/`, `src/game/`, `src/ui/`                           | Integration: a round trip keeps deletions and resumes the active mission. A corrupt file leaves the save unchanged | To do   |
| 4     | Episode 1 content checked against the story and Module 0 | `src/floors/ground-floor/missions.sql`                      | E2E: one full run from the desk to the lift to Floor 1 on the new world                                            | Partial |

Rules for every PR:

- No code comments or TODOs.
- No special cases for one floor in `src/engine/`.
- No SQL in Three.js code.
- Keep IDs and the `world.scene_objects` contract stable.
- Before pushing, run `npm run typecheck`, `npm run format:check`, `npm test` and `npm run build`. Playwright needs Node 25 and `--workers=1` when other worktrees use port 4173.

## 5. Decisions

1. The third-person chase camera ships in this episode and replaces the overhead view (phase 5 is done).
2. The player name stays `Riley` for now.
3. The next floor is called "Floor 1" to match `current_floor = 1`.
4. The player and the Ground Floor staff use the #53 rigged characters.
5. The dialogue follows `docs/story/script.md` and `floor-0-the-revelation.md`. The server is in the left corner of the floor, as in the script.
6. Answered: on the Ground Floor, generators, cameras, vents and alarms are props only. Module 0 only reads data, and the script has Zolom spot only the `elevators` table.
