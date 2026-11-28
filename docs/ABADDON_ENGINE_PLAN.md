# Project Abaddon — Game engine plan

Build a third-person 3D game with Three.js where SQL changes the room the player is standing in. First playable milestone: Floor 1 opening, plus a minimal Floor 2 proving that databases and scenes are isolated. See [Floor 1 scaffold LLD](ABADDON_FLOOR_1_LLD.md) for module ownership, scene contracts, and acceptance tests. The foundation boots an empty WebGL 2 scene and reads a bounded scene snapshot from an IndexedDB-backed PGlite worker. Campaign content, movement, progress checkpoints, and the player SQL editor are not part of the foundation.

## Decisions that supersede the story drafts

| Older draft | Engine requirement |
| --- | --- |
| Floor 1 uses a schema in one campaign database | Each floor has its own isolated database, seeded and migrated independently. `ground_floor` can stay as a schema **inside** Floor 1 to preserve its tutorial queries. |
| Walk to a terminal to unlock the editor | Press `E` anywhere. Terminal CTA can introduce or prefill SQL, never gate access. |
| Floor 1 only allows the guided write; Floor 5 is read-only | These are lesson or archive rules, not bans on editing floor objects. Floor 1 teaches reads first and offers a guided lift write. Floor 5's shutdown archive can stay read-only; its world objects remain editable. |
| Dialogue box shown in a corner of the sketch | Position dialogue at its active CTA. Opening message points to the desktop. |

Preserve the campaign's learning sequence. Rewrite affected tutorial lines and query expectations when implementing the slice. Verify what PGlite actually returns for `current_database()`; show the active game floor in the editor independently and do not rely on PostgreSQL database names for routing.

## Reuse from sibling projects

### SQL engine: `../sql_engine`

Reuse the existing PGlite Web Worker runner in `src/sql.worker.ts` and evolve the typed contract in `src/sql-protocol.ts`. Keep the column/positional-row format (supports duplicate column labels), affected-row counts, and ready/result/error states. If using Monaco, reuse the local worker setup in `src/monaco.ts` and Ctrl/Cmd+Enter behavior; do not port the playground shell or its customer/order seed. The sibling is a private Vite app, not an importable package; bring the small runner and protocol into Abaddon rather than adding a runtime dependency on the sibling checkout.

Today the worker starts one in-memory database, runs raw multi-statement `db.exec`, and slices each result to 200 rows **after** materialization. The host kills and reseeds the worker on a five-second timeout. Before connecting player SQL, add per-save/per-floor storage, request correlation, bound parameters for authored queries, statement/permission enforcement, and resource limits before materialization. Recover or reopen the persisted floor on timeout; never reseed automatically. If a worker disconnects near commit, reload the floor and report uncertain completion rather than retrying the write. Adapt the playground tests for joins, duplicate labels, errors, and row reporting; replace the old timeout-reseed and multi-statement expectations with game-policy checks.

### Art only: `../game_poc/episode-3d/art`

- Use the POC's industrial art and third-person play experience as references. Author or adapt models in Blockbench, retain editable `.bbmodel` sources, and export `.glb` for Three.js `GLTFLoader`. Do not port POC game code, tests, seeds, or generation scripts.
- Keep the static shell separate from SQL-editable props. Export desks, terminals, and lifts as separate models; their floor records own placement, collision, and interactions.
- Use the supplied Quaternius Hoodie character for the player, with its existing idle and walk clips. Verify the asset's redistribution terms before tracking or shipping it.

## Engine design

- **Floor store:** Use an IndexedDB-backed PGlite store per save slot and floor. Use the active floor ID from game state to select the instance. Keep saves and mission metadata outside the player-queryable floor data. Use shared world migrations plus floor-specific migrations and seeds; reopening a floor must not reseed player edits.
- **World records:** Use `world.objects` for generic objects and typed floor tables for lesson objects, e.g. `ground_floor.elevators`. A floor-owned `world.scene_objects` projection combines those rows into one engine contract. Each object has one owning row; never duplicate editable state. Seed desktops, lifts, signs, and other canvas objects through these records. Player-controlled movement can animate between positions, but SQL-authored changes to the player's state must also reach the live player, not be overwritten by stale runtime state. Asset files and animation frames are not database records.
- **3D projection:** Map existing floor `x/y` and `width/height` to the Three.js `X/Z` ground plane and footprint. `Y` is model elevation; do not repurpose `layer` or migrate saved coordinates for the renderer. The playable slice adds a third-person follow camera, camera-relative movement, and projected DOM anchors. Keep geometry and asset loading inside `engine/`, not in the database or overlays.
- **World projection:** Load committed rows on entry and after successful writes. Reconcile by stable ID: spawn added objects, update changed visuals and behavior, despawn removed objects and unregister their collisions and CTAs. Start with a full floor read after writes, not a read every frame. An insert for a registered object kind needs no scene-code edit; a new kind may need new assets or behavior.
- **SQL boundary:** Treat text editor and query blocks as clients of one runner. Start with one `SELECT`, `INSERT`, `UPDATE`, or `DELETE` statement per run, enforced via a supported parser and database permissions, not a keyword check. Use a restricted role limited to intended tables and operations. Keep schema changes, role changes, external capabilities, and engine metadata outside that role. Verify the chosen PGlite integration can enforce these boundaries and cancel over-budget work before wiring it to player input. Run queries off the render thread, bound result size and execution, and roll back rejected or failed writes. Render query results and row labels as text.
- **Run lifecycle:** Capture active floor at Run, serialize runs for that floor, then execute → commit → read a fresh snapshot → reconcile if that floor is still active. Never apply a late Floor 1 result to Floor 2. On post-commit refresh failure, report that the write committed and offer refresh; don't suggest blindly rerunning it. On constraint or execution failure, show the error and leave the scene unchanged.
- **Missions:** Use query results and committed state, plus gameplay prerequisites. For Floor 1, confirming the right lift and boarding it are separate from changing its row; advance only after verifying the committed lift state while the mission is ready. If experimentation removes a required object, offer a confirmed floor reset that restores its seed and resets dependent mission progress without touching other floors.
- **UI:** Keep the canvas visible behind a bottom SQL editor. Show active floor, Run, results/errors, and accessible open/close controls. `E` opens from anywhere outside focused text controls; route gameplay input away while editing. Place Zolom's bubble near the source object's screen position. Update on camera movement, object movement, and resize. Flip or clamp the bubble at viewport edges while preserving its pointer; dismiss if its source is gone or no longer visible. Keep dialogue text and CTA controls keyboard-accessible.

## Build in this order

1. **Scaffold and prove database isolation.** Set up a minimal Three.js + TypeScript app and test runner. Integrate the existing SQL worker and verify two PGlite instances, persisted state, supported SQL policy, resource limits, and denied access to protected data. If PGlite cannot enforce the boundary, choose a safer isolated execution design before exposing the editor.
2. **Make one room live.** Seed a desktop, two lifts, and a sign. Render the Floor 1 snapshot. Add the bottom editor and `E`; prove a valid `INSERT` spawns a sign, `UPDATE` moves or relabels it, and `DELETE` removes it and its interactions. Add persistence and confirmed reset.
3. **Play the opening.** Add the desktop-anchored Zolom CTA and terminal guidance. Bind player name in the guided lookup. Accept equivalent correct results. Board the maintenance lift, run the guided update, and transition only after verifying the committed change. Test that the freight lift is unaffected.
4. **Prove two floors.** Seed a minimal Archives with its own database. Verify duplicate object IDs can exist on separate floors, navigation shows the correct scene and query target, edits survive re-entry, and a delayed query or floor reset cannot affect another floor's scene or data.
5. **Expand campaign.** Add remaining missions and keyboard-accessible query blocks using the same runner. Add object kinds only as content needs them. Defer multiplayer, generic entity systems, and scene scripting infrastructure.

## First playable acceptance checks

- From the far side of the room, press `E` without touching a terminal. Type `e` normally in the editor; close and regain movement controls.
- Open Zolom dialogue at the desktop, move the camera and resize, then remove the anchor via SQL. Bubble follows while visible and disappears when the source is removed.
- Insert, update, and delete an interactive object from the editor. Check both rendered state and collision/CTA state. Rejected and rolled-back writes leave persisted rows and scene unchanged. A timeout with unknown commit status reloads persisted state without retrying or reseeding.
- Run lesson queries with different valid SQL; incorrect results or early edits do not auto-complete the mission. Run the guided lift write after boarding and land on Floor 2.
- Edit Floor 2, revisit Floor 1, reload the save, and reset one floor. Verify each floor shows only its own committed state and reset leaves the other floor unchanged.
