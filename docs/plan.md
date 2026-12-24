# Episode 1 plan: The Revelation (Ground Floor)

Branch: `feat/episode-1-revelation` from `origin/main` (`52bdceb`). Pull requests go from `srimanh/project_abaddon` into `The-Reservoir-Dogs/project_abaddon:main`.

Sources: [engine rules](../.agents/skills/abaddon-engine/SKILL.md), [Floor 0 story](story/floor-0-the-revelation.md), [script](story/script.md), [SQL curriculum](curriculum/SQL_CURRICULUM.md), [asset specs](assets/), issues #19, #30, #37 and #17 (the merged baseline).

## Goal

Replace the current prototype ground floor with the world the engine rules describe. The player should still play through the Episode 1 story from start to finish:

**Zolom contacts the player at their desk → they find the server → read the floor database → find their own desk → find the lift by query → run a guided `UPDATE` → ride to Floor 1.**

## 1. What we have today

| Area              | Current state                                                                                                                                                                               | Where                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Storage           | One PGlite database per save and floor, kept in IndexedDB                                                                                                                                   | `src/db/floor-store.ts`, `src/db/sql.worker.ts`                    |
| World tables      | `world.objects` (31 props), `world.npcs` (5 staff), `ground_floor.desktops` (6 desks), `ground_floor.elevators` (2 lifts). Position and size are stored in the same rows as the asset data. | `src/db/migrations/`, `src/floors/ground-floor/001–005*.sql`       |
| Renderer contract | `world.scene_objects` view with a `UNION` of all tables                                                                                                                                     | `001_ground_floor.sql`, `002_expansion.sql`                        |
| Missions          | Nine beats hardcoded in TypeScript. Some are checked against the SQL text the player typed.                                                                                                 | `src/floors/ground-floor/checkpoints.ts`, `src/db/expectations.ts` |
| Progress          | JSON in the IndexedDB `abaddon-progress` store, with one fixed key                                                                                                                          | `src/game/progress.ts`                                             |
| Layout            | 10 rooms plus a passage, laid out as a 2D plan                                                                                                                                              | `src/floors/ground-floor/plan.ts`                                  |
| Camera            | Third-person 3D view with mouse look, which the target design does not want                                                                                                                 | `src/engine/canvas.ts`                                             |
| Second floor      | A placeholder arrival room                                                                                                                                                                  | `src/floors/catalog.ts`                                            |

Gaps against the engine rules:

1. Position and size are mixed into the asset tables, and there are no placement tables with real foreign keys.
2. Missions, dialogue and checkpoint criteria live in code. There is no private gameplay database.
3. Some checkpoints compare the SQL text the player typed. The rules say to compare query results or committed state.
4. Progress is stored as untyped JSON with no save slots and no version migration path.
5. The view uses mouse look instead of the overhead semi-2D view.

## 2. Target databases

### 2.1 Floor database: `ground-floor` (the player can query it)

There is one database per save. It uses the same PGlite worker and IndexedDB storage as today. Asset tables hold only IDs and the attributes in the asset specs. Placement tables hold `x, y, width, height` and reference their asset with a real foreign key and `ON DELETE CASCADE`.

| Asset table | Key attributes                               | Placement table       | Story use                                |
| ----------- | -------------------------------------------- | --------------------- | ---------------------------------------- |
| `desktops`  | `desktop_id`, `operator_name UNIQUE`         | `desktop_placements`  | Player's desk, the `WHERE` lesson        |
| `servers`   | `server_id`, `temperature`, `aisle`          | `server_placements`   | Database terminal that opens the editor  |
| `elevators` | `elevator_id`, `door_state`, `current_floor` | `elevator_placements` | Lift found by query, the guided `UPDATE` |
| `staff`     | `staff_id`, `name`, `job`, `behavior`        | `staff_placements`    | Chipped workers who wander the floor     |
| `props`     | `prop_id`, `asset_key`, `label`, `solid`     | `prop_placements`     | Shell decoration, read-only to missions  |

- `world.scene_objects` keeps its column names and stays the renderer's only input. It is rebuilt as placement rows joined to asset rows.
- Player SQL is limited to `SELECT`, `INSERT`, `UPDATE` and `DELETE` on these tables. It goes through `src/db/sql-policy.ts`, with bounded execution and output.
- Generators, PDUs, cooling, vents, cameras and alarms are out of scope for Episode 1 (Module 0 only reads data). We add them on the floors that teach them.

### 2.2 Gameplay database (shipped with the game, read-only, the player cannot query it)

| Table         | Holds                                                                                         |
| ------------- | --------------------------------------------------------------------------------------------- |
| `missions`    | `mission_id`, `title`, `mission_type main/sub`, `parent_mission_id`, `floor_id`, `sort_order` |
| `dialogue`    | `line_id`, `mission_id`, `speaker`, `text`, `sort_order`, `action_label`                      |
| `checkpoints` | `mission_id`, `kind result/state/action`, criterion data, optional `suggested_sql`            |
| `anchors`     | `mission_id`, `floor_id`, `source`, `asset_id`, where Zolom's dialogue bubble points          |
| `unlocks`     | `mission_id`, `unlocks_mission_id`                                                            |

This database is seeded from files in `src/floors/ground-floor/`. Other stores refer to its rows by stable ID, with no foreign keys across databases. The game shows the player only the active guidance, never the grading criteria.

### 2.3 Player save database (per save, the player cannot query it)

`save_meta` (version, slot, created), `progress` (current floor and mission, completed missions) and `resume` (pending reset). This replaces `abaddon-progress` through a versioned migration that keeps the old JSON readable until the new save has been checked.

### 2.4 Upgrading existing saves (migration `006_placements.sql`)

1. Create the placement tables. Copy each existing row's `x, y, width, height` into them, keeping the same IDs.
2. Move `world.objects` and `world.npcs` rows into `props`/`staff` and their placements. Keep any edits the player made.
3. Drop the old geometry columns. Rebuild `world.scene_objects` with the same contract.
4. Never reseed silently. Do not bring back seed rows the player deleted.
5. Test: an edited save from today's build upgrades cleanly, then plays through Episode 1.

## 3. Episode 1 beats (Module 0, 16%)

| #   | Beat                                                 | Anchor                   | Curriculum                  | Checkpoint (compares results or state, not SQL text)                           |
| --- | ---------------------------------------------------- | ------------------------ | --------------------------- | ------------------------------------------------------------------------------ |
| 1   | Anonymous message, the player presses **Run**        | Player desk              | n/a                         | Action `run-script`                                                            |
| 2   | Zolom makes contact, the player picks **Help Zolom** | Player desk              | n/a                         | Action `help-zolom`                                                            |
| 3   | Zolom asks the player to find a server               | Player desk, then server | n/a                         | Player is within range of the server and opens the editor                      |
| 4   | Inspect the database                                 | Server                   | 0.1 Tables and columns      | Result includes every floor table and column                                   |
| 5   | List every desktop                                   | Server                   | 0.2 `SELECT *` / `FROM`     | Result equals the full `desktops` rows                                         |
| 6   | Find your own desk                                   | Server                   | 0.3 Columns + `WHERE =`     | Result is exactly one row, with the player's `desktop_id`                      |
| 7   | List the tables                                      | Server                   | 0.1 (reinforced)            | Result includes `elevators`                                                    |
| 8   | Read the elevators table with no template            | Server                   | 0.4 Reading a new table     | Result has both lifts, with `door_state` and `current_floor`                   |
| 9   | Go to the lift and run the guided `UPDATE`           | Lift                     | Preview of 1.4 (not graded) | Committed state: `lift-01` is `closed`, on floor 1, and the player is in range |
| 10  | Ride to Floor 1                                      | Lift                     | n/a                         | Floor changes, the save records it and the dialogue closes                     |

Recovery: if the player deletes the player's desk, the server or `lift-01`, the mission does not advance. Instead, Zolom offers a **floor reset** that needs confirmation. It restores the authored rows and leaves other floors alone.

## 4. Characters on the Ground Floor

| Character      | Presence                              | Asset                                    | Notes                                                                                                                    |
| -------------- | ------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Player (Riley) | Controllable                          | `public/assets/ground-floor/hoodie.glb`  | `playerName` in `catalog.ts`. Owns one desk.                                                                             |
| Zolom          | Voice only, through the player's chip | None                                     | Dialogue bubble anchored to the active CTA, never top right                                                              |
| Apollyon Bot   | One Sentinel patrolling a fixed route | `public/assets/characters/apollyon-bot/` | Atmosphere only in Episode 1. Not a threat yet.                                                                          |
| Chipped staff  | 3–5 wandering workers                 | Existing avatars                         | Replace the placeholder names Mara, Rowan, Ivo, Sana and Elliot with desk operators so the `WHERE` lesson has real names |

Rico, Mira, Sargon and Karen are **not** on the Ground Floor. The story releases them on Floor 1 (Episode 2). Their models are already in `public/assets/characters/` for that work.

## 5. Delivery plan (one PR per phase, test first)

| Phase | PR                                                       | Owning folders                                     | Tests (red first)                                                                                                                       |
| ----- | -------------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Placement tables and migration 006                       | `src/floors/ground-floor/`, `src/db/`              | Integration: new save, upgrade from an edited save, deleting an asset cascades to its placement                                         |
| 2     | Gameplay database and checkpoints based on results       | `src/floors/ground-floor/`, `src/game/`, `src/db/` | Unit: equivalent queries pass and edits while a checkpoint is locked do not. Integration: the player cannot read the gameplay database. |
| 3     | Player save database and progress migration              | `src/game/`, `src/db/`                             | Integration: old JSON progress is migrated, and a corrupt save is rejected without changes                                              |
| 4     | Episode 1 content: dialogue, anchors, characters, layout | `src/floors/ground-floor/`, `public/assets/`       | E2E: one critical run from the desk to the lift to Floor 1                                                                              |
| 5     | Overhead semi-2D view (issue #30, can run separately)    | `src/engine/`                                      | Unit: movement along floor axes. E2E: no pointer lock.                                                                                  |

Rules for every PR:

- No code comments or TODOs.
- No special cases for one floor in `src/engine/`.
- No SQL in Three.js code.
- Keep IDs and the `world.scene_objects` contract stable.
- Before pushing, run `npm run typecheck`, `npm run format:check`, `npm test` and `npm run build`.

## 6. Open decisions

1. Should the overhead view (phase 5) ship in this episode or as its own PR?
2. Player name: keep `Riley`, or let the player enter one?
3. Floor numbering: the lift goes to `current_floor = 1`, but `catalog.ts` calls the next floor "Second Floor". Rename it to "Floor 1".
4. Does Apollyon Bot appear in Episode 1 or only from Floor 1?
