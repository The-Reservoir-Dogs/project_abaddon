# Project Abaddon — Game engine plan

Build a 2D Kaplay game where SQL changes the room the player is standing in. First playable milestone: Episode 1 on the Ground Floor, plus a minimal destination proving that databases and scenes are isolated. The [Ground Floor LLD](ABADDON_FLOOR_1_LLD.md) and [supplied script](ABADDON_FLOOR_1.md) control Episode 1 dialogue, encounter order, and floor numbering. The [README](../README.md) tracks local play and current implementation status.

## Decisions that supersede the story drafts

| Older draft | Engine requirement |
| --- | --- |
| Use one campaign database | Each floor has its own isolated database, seeded and migrated independently. `ground_floor` is a lesson schema inside the Ground Floor store. |
| Walk to a terminal to unlock the editor | Press `E` anywhere. In Episode 1, the server CTA starts the scripted lesson, not editor access. |
| Floor 1 only allows the guided write; Floor 5 is read-only | These are lesson or archive rules, not bans on editing floor objects. Floor 1 teaches reads first and offers a guided lift write. Floor 5's shutdown archive can stay read-only; its world objects remain editable. |
| Dialogue box shown in a corner of the sketch | Position dialogue at its active CTA. Opening message points to the desktop. |

Preserve the supplied Episode 1 dialogue and learning sequence. Adapt internal query expectations without adding story beats. Verify what PGlite actually returns for `current_database()`; show the active game floor in the editor independently and do not rely on PostgreSQL database names for routing.

## Reuse from sibling projects

### SQL engine: `../sql_engine`

Reuse the existing PGlite Web Worker runner in `src/sql.worker.ts` and evolve the typed contract in `src/sql-protocol.ts`. Keep the column/positional-row format (supports duplicate column labels), affected-row counts, and ready/result/error states. If using Monaco, reuse the local worker setup in `src/monaco.ts` and Ctrl/Cmd+Enter behavior; do not port the playground shell or its customer/order seed. The sibling is a private Vite app, not an importable package; bring the small runner and protocol into Abaddon rather than adding a runtime dependency on the sibling checkout.

Today the worker starts one in-memory database, runs raw multi-statement `db.exec`, and slices each result to 200 rows **after** materialization. The host kills and reseeds the worker on a five-second timeout. Before connecting player SQL, add per-save/per-floor storage, request correlation, bound parameters for authored queries, statement/permission enforcement, and resource limits before materialization. Recover or reopen the persisted floor on timeout; never reseed automatically. If a worker disconnects near commit, reload the floor and report uncertain completion rather than retrying the write. Adapt the playground tests for joins, duplicate labels, errors, and row reporting; replace the old timeout-reseed and multi-statement expectations with game-policy checks.

### Art only: `../game_poc/public/assets`

- `episode-01/player-spritesheet.png`: preferred player art. 128 × 160 sheet, 4 × 4 cells of 32 × 40, rows down/left/right/up. Use nearest-neighbor scaling; use the sheet in Kaplay rather than four GIFs. Separate idle PNG available. Episode README describes the art as original.
- `episode-01/ground-floor.png`: 1280 × 800 original art reference, not the palette of the running POC. Match the live prototype’s steel-gray floor and work areas. Keep architecture and editable furniture in separate sprites so SQL moves and deletions match what the player sees.
- `gather/`: individual prop references from [Gather Town Assets](https://www.figma.com/community/file/1040459190315264917/gather-town-assets). The [Ground Floor art shortlist](ABADDON_FLOOR_1_LLD.md#art-sourcing) tracks known Figma nodes, new export targets, and source/license checks. Keep Gather binaries out of tracked/shipped assets until cleared. Skip `subject.png` in favor of the documented episode spritesheet.
- Do not port or use POC game code, tests, seed data, or generation scripts as implementation references.

## Engine design

- **Floor store:** Use an IndexedDB-backed PGlite store per save slot and floor. Use the active floor ID from game state to select the instance. Keep saves and mission metadata outside the player-queryable floor data. Use shared world migrations plus floor-specific migrations and seeds; reopening a floor must not reseed player edits.
- **World records:** Use `world.objects` for generic objects and typed floor tables for lesson objects, e.g. `ground_floor.elevators`. A floor-owned `world.scene_objects` projection combines those rows into one engine contract. Each object has one owning row; never duplicate editable state. Seed desktops, lifts, signs, and other canvas objects through these records. Player-controlled movement can animate between positions, but SQL-authored changes to the player's state must also reach the live player, not be overwritten by stale runtime state. Asset files and animation frames are not database records.
- **World projection:** Load committed rows on entry and after successful writes. Reconcile by stable ID: spawn added objects, update changed visuals and behavior, despawn removed objects and unregister their collisions and CTAs. Start with a full floor read after writes, not a read every frame. An insert for a registered object kind needs no scene-code edit; a new kind may need new assets or behavior.
- **SQL boundary:** Treat text editor and query blocks as clients of one runner. Start with one `SELECT`, `INSERT`, `UPDATE`, or `DELETE` statement per run, enforced via a supported parser and database permissions, not a keyword check. Use a restricted role limited to intended tables and operations. Keep schema changes, role changes, external capabilities, and engine metadata outside that role. Verify the chosen PGlite integration can enforce these boundaries and cancel over-budget work before wiring it to player input. Run queries off the render thread, bound result size and execution, and roll back rejected or failed writes. Render query results and row labels as text.
- **Run lifecycle:** Capture active floor at Run, serialize runs for that floor, then execute → commit → read a fresh snapshot → reconcile if that floor is still active. Never apply a late Floor 1 result to Floor 2. On post-commit refresh failure, report that the write committed and offer refresh; don't suggest blindly rerunning it. On constraint or execution failure, show the error and leave the scene unchanged.
- **Missions:** Load floor-owned checkpoint records with prerequisites, anchors, and completion rules that consume CTA events, query results, or committed state changes. Save completed IDs in private storage and unlock story actions independently of exploration/editor access. Keep reference SQL and evaluation details out of the UI. Episode 1 departure requires the scripted committed lift change from nearby, with no separate boarding. Use a protected same-transaction receipt to recover departure if the separate progress save is interrupted. Confirmed floor reset clears only that floor's world and checkpoint state.
- **UI:** Fill the browser viewport with the canvas; no page header or footer. Keep the canvas visible behind a bottom-centered SQL editor. Show active floor, Run, results/errors, and accessible open/close controls. `E` opens from anywhere outside focused text controls; route gameplay input away while editing. Place Zolom's bubble near the source object's screen position. Update on camera movement, object movement, and resize. Flip or clamp the bubble at viewport edges while preserving its pointer; dismiss if its source is gone or no longer visible. Keep dialogue text and CTA controls keyboard-accessible.

## Build in this order

1. **Scaffold and prove database isolation.** Set up a minimal Kaplay + TypeScript app and test runner. Integrate the existing SQL worker and verify two PGlite instances, persisted state, supported SQL policy, resource limits, and denied access to protected data. If PGlite cannot enforce the boundary, choose a safer isolated execution design before exposing the editor.
2. **Make one floor live.** Seed the opening desktops, server, two lifts, and optional exploration props. Render the Ground Floor snapshot. Add the bottom editor and `E`; prove freeform `INSERT`, `UPDATE`, and `DELETE` change props, collisions, and interactions without advancing a story checkpoint. Add persistence and confirmed reset.
3. **Play the opening.** Anchor Zolom's dialogue to the desktop, server, and lift. Bind the player name in the guided lookup and accept equivalent correct results. Run the guided update near the ground-floor lift and transition only after verifying the committed change. Test that the third-floor lift is unaffected.
4. **Prove two floors.** Seed a minimal next-floor destination with its own database. Verify duplicate object IDs can exist on separate floors, navigation shows the correct scene and query target, edits survive re-entry, and a delayed query or floor reset cannot affect another floor's scene or data.
5. **Expand campaign.** Add remaining missions and keyboard-accessible query blocks using the same runner. Add object kinds only as content needs them. Defer multiplayer, generic entity systems, and scene scripting infrastructure.

## First playable acceptance checks

- From the far side of the room, press `E` without touching a terminal. Type `e` normally in the editor; close and regain movement controls.
- Open Zolom dialogue at the desktop, move the camera and resize, then remove the anchor via SQL. Bubble follows while visible and disappears when the source is removed.
- Insert, update, and delete an interactive object from the editor. Check both rendered state and collision/CTA state. Rejected and rolled-back writes leave persisted rows and scene unchanged. A timeout with unknown commit status reloads persisted state without retrying or reseeding.
- Run lesson queries with different valid SQL; incorrect results or early edits do not auto-complete the mission. Run the guided write near the ground-floor lift and land on the next floor after it closes.
- Edit Floor 2, revisit Floor 1, reload the save, and reset one floor. Verify each floor shows only its own committed state and reset leaves the other floor unchanged.
