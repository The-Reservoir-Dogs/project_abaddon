# Episode 1 — The Revelation: Ground Floor LLD

## 1. Scope and source of truth

Episode 1 includes **both** Scene 1 at the desktop and Scene 2 at the database server and lift. Between those beats, the player can explore and edit a furnished Ground Floor. End when the lift closes and takes the player to the next floor. A minimal destination can prove the transition; Episode 2 dialogue, characters, and puzzles are out of scope.

The [supplied Episode 1 script](ABADDON_FLOOR_1.md) controls dialogue, actions, and order. The transcript is unchanged. When implementing spoken text, fix only spelling, grammar, and punctuation; keep meaning, speaker, sequence, and player actions intact. Parentheticals describing queries are author notes, not dialogue. Use **Zolom**, as named in Episode 1. The [engine plan](ABADDON_ENGINE_PLAN.md) governs shared internals where compatible. Do not bring over the older draft's sign clue, separate lift-ID puzzle, boarding action, or `1 → 2` update.

**Numbering:** Call the starting room **Ground Floor** and store it as `current_floor = 0`. The next room is called **Second Floor** in the draft and the scripted write stores `current_floor = 1`. Keep human-facing names, stable game floor IDs, and lift database values separate; don't derive one from another. The other lift is shown on the **Third Floor** and is not moved by the lesson.

## 2. Screen, room, and anchors

Use the supplied sketch as a layout for the screen, not a floor map. The Kaplay canvas fills the browser viewport edge to edge at every supported size. No page header, footer, margins, or reserved space for UI. Resize the viewport and camera without stretching the art or adding letterbox bars. The character moves in the room; the opening spawn is at the working desktop, the server is in the left corner, and the ground-floor lift must be reachable from the server. The sketch's top-right dialogue position is illustrative, not fixed.

- **World:** Give the player a compact floor with connected spaces: the left-corner server bay, central workstations, north-east lift lobby, and south break and meeting areas. Leave a clear cross-floor aisle between the server and lift plus a loop through the south wing. No locked doors or one-way barriers between these areas. Start at the working desktop; show the ground-floor lift open and the other lift away. Render all editable furniture and lift doors from floor records, never baked into the background.
- **Dialogue:** Use one HTML bubble over the canvas. Anchor the anonymous message, Zolom's opening, and **Help Zolom** to the player's desktop. Keep the next line there while it directs the player toward the server. Anchor SQL tutoring and the instruction to go to the lift to the server. Once the player reaches the correct lift, anchor the guided command to that lift. The other lift never hosts this CTA.
- **Placement:** Project the active object's world anchor through the Kaplay camera into CSS pixels relative to the overlay root. Reposition on camera or object movement, canvas resize, and editor layout changes. Prefer above the object, then flip or shift to stay on screen and clear of the editor; keep the pointer aimed at its object. If the anchor is offscreen, hide the bubble without advancing the beat. Restore it when the anchor is visible again; remove it on object deletion or floor change. No screen-corner fallback.
- **Editor:** A bottom-centered HTML overlay, as in the sketch, not a footer. Open it from the server's **Open DB Editor** CTA for the scripted lesson. Show active floor, editable SQL, **Run**, results/errors, and Close. On smaller screens, constrain the panel to the viewport and scroll results inside it. Preserve the canvas behind it. Keep the shared `E` shortcut; opening the editor away from the server does not start or advance the lesson. Editor keystrokes stay in the editor, and closing it restores gameplay focus. CTAs are keyboard-operable.

## 3. Script beats and completion rules

This table maps the script to game state; it is not replacement dialogue. Authored hints and SQL appear only at their scripted beat. A failed or incorrect query keeps the current beat. Don't add confirmations or quizzes between beats.

| Beat | Object | Player action and completion signal |
| --- | --- | --- |
| `desktop-message` | Working desktop | Start at the desktop with the anonymous message. Clicking **Run** starts the scripted contact via a built-in game action, not a SQL run or arbitrary code execution. |
| `zolom-contact` | Working desktop | Present the script's Zolom lines in order. **Help Zolom** advances to server guidance. |
| `find-server` | Working desktop → left-corner server | Deliver the line asking whether the player can find a server. Near the server, show **Open DB Editor**. Using that CTA opens the editor and starts the lesson. A prior `E` press does not count. |
| `inspect-database` | Server | Zolom introduces SQL and supplies one query. Its result identifies the connected database and lists Ground Floor tables and their columns. No extra database-discovery run. |
| `list-desktops` | Server | Zolom supplies `SELECT *` from desktops. The result shows all desktop records; it is not another catalog query. |
| `find-own-desktop` | Server | Zolom supplies the `WHERE` lookup by player name. Results contain exactly the player's desktop row. |
| `list-tables` | Server | Zolom asks to list the tables. The result reveals `elevators`. Keep this beat despite the earlier catalog output. |
| `inspect-elevators` | Server | Zolom asks what columns the elevator table has. The player writes the query; its result shows the relevant columns and both lifts, one at Ground Floor and one at Third Floor. Don't prefill the solution or add a separate lift-ID query. Then deliver the instruction to go near the lift. |
| `operate-lift` | Ground-floor lift | When the player is near the correct lift, show the supplied update in the editor. The player runs it. On commit, verify that this lift changed from open at `0` to closed at `1`, animate closure, and transition to the next floor. No separate boarding input. |

### Checkpoints and unlocks

Declare beats as floor content records in `src/floors/ground-floor/checkpoints.ts`, not `if` chains in the editor, renderer, or session. Each record has a stable `id` (table above), `requires` (previous row's ID; none for `desktop-message`), `anchorId`, `dialogueKey`, and a completion rule: `cta(actionId)`, `result(expectationId)`, or `committedChange(expectationId, proximityAnchorId)`. Store hints as optional `offeredQueryId` references. The eight records form this episode's authored sequence; the shared evaluator only knows these rule types. `operate-lift` completion unlocks the next floor and queues the scripted transition.

Example checkpoint record (references to floor-owned data, not executable script):

```json
{
  "id": "find-own-desktop",
  "requires": ["list-desktops"],
  "anchorId": "server-01",
  "dialogueKey": "find-own-desktop",
  "offeredQueryId": "find-own-desktop",
  "completion": { "type": "result", "expectationId": "own-desktop-by-player-name" }
}
```

That expectation binds the saved player name and uses the private desktop lookup below. Completing the record makes `list-tables` eligible because it names `find-own-desktop` as a prerequisite. The lift record declares `second-floor` as its unlock target; the runner never chooses a floor from a returned value.

The player can move, explore, and run SQL without following the prompts. Unlocks affect available dialogue and story actions, not walkability or the SQL editor. Only evidence from the active, unlocked beat counts; don't retroactively award later checkpoints from exploratory queries. Show normal results, errors, and the script's next dialogue when earned. Never show expected outputs, pass/fail badges, scores, or “test case” language in gameplay.

Persist completed checkpoint IDs in app-private IndexedDB by `(saveId, floorId)`, with a save format version. Save completion before revealing the next beat. On reload, derive the next unlocked beat from completed IDs and restore its dialogue when the anchor is visible; don't replay cleared beats or remember transient UI state. Capture floor, generation, active beat, and lift proximity at Run; ignore replies that no longer match. For the final write, commit a small protected receipt with the verified transition in the same floor transaction (run ID, floor-save generation, checkpoint ID). After commit, update the private save with completion, next-floor unlock, and pending arrival together. If the tab closes between stores, replay the receipt idempotently on reopen; never rerun the player's SQL. Resume pending arrival without requiring another write. An already-closed lift at `1` without a qualifying receipt does not complete the beat. A confirmed floor reset must clear that floor's checkpoints and pending departure, invalidate old receipts/replies, and restore its seed without altering other floors' world records or checkpoints.

## 4. Database and seed records

Use one IndexedDB-backed PGlite database per save and floor (`idb://abaddon/<saveId>/ground-floor`). The catalog maps `ground-floor` and `second-floor` to distinct stores; SQL result text never selects a store. Apply versioned shared and Ground Floor migrations and seed once in a transaction. Use app-bound parameters for the player's name in setup and guided queries. Keep seed IDs stable regardless of UI labels. The player role can inspect and edit allowed world/lesson data, but cannot reach `abaddon_internal` (migration state and departure receipts) or the separate IndexedDB progress store.

| Owner | Ground Floor records and fields |
| --- | --- |
| `world.objects` | Player spawn, left-corner server, and other generic objects. Shared presentation fields define position, size, layer, asset, label, solidity, and CTA. |
| `ground_floor.desktops` | `desktop_id`, `label`, unique `operator_name`, plus placement/presentation fields. Seed the player's working desktop and at least one other desktop with a different operator. Use the same player name in the seed and the guided lookup. |
| `ground_floor.elevators` | `elevator_id`, `label`, `door_state` (`open` / `closed`), `current_floor`, plus placement/presentation fields. Example stable lesson ID: `lift-01`, open at `0`. Put the other lift at Third Floor (example stored value `3`); do not use that value for routing. |
| `world.scene_objects` | Project generic objects, desktops, and lifts into the shared scene shape. Lift attributes carry `door_state` and `current_floor` from the owning row. Identity is `(source, id)` within one floor. No second mutable copy of lift or desktop state. |

Use the existing shared geometry bounds for all three object tables; restrict `kind`, `asset_key`, and `cta_key` to registered values. Desktop and lift IDs are nonempty text primary keys; `operator_name` is nonempty, unique text; `door_state` is constrained text; `current_floor` is a nonnegative integer bounded by the campaign's supported lift values. Carry `doorState` and `currentFloor` as typed lift attributes in the scene projection. Keep the view and stable identity read-only to the player role; editable records remain the source of truth.

### Initial object records

The **1792 × 1120** room expands east and south with the Records Annex, Power Bay, and Staff Concourse. The floor and props use the steel-gray palette sampled from the running POC, not its unused bright map PNG. Default furniture footprints are smaller; a smooth camera follows the player instead of fitting the whole room. No POC code or gameplay is reused. Clamp at room edges; snap on spawn, SQL teleport, and in reduced-motion mode. Dialogue and object CTAs project through that same camera.

| Owner | Seeded records |
| --- | --- |
| `world.objects` | Player, database server at the left, six racks, desk chairs, plants, sofa and coffee table, stools, meeting table and chairs, and noticeboard. Exact bounds and CTA keys: [original wing seed](../src/floors/ground-floor/seed.sql) and [new wing seed](../src/floors/ground-floor/seed-annex.sql). |
| `ground_floor.desktops` | Six visible desks match the six workstation sprites. `desk-01` is the player's Intake Desk and starts the scripted contact. The other five provide real rows for the lesson. |
| `ground_floor.elevators` | `lift-01` starts open at `0`; `lift-02` starts closed at `3`. Positions and visual bounds follow the original art. |
| `world.npcs` | Mara (Floor Technician), Rowan (Records Clerk), and Ivo (Facilities Attendant). Sana (Records Archivist) and Elliot (Power Technician) roam the new wing. Their seed rows specify their home and movement settings. |

Keep a clear approach to story objects and allow detours through the break and meeting areas. Approach a prop and press `F` or click **Inspect** to read its current row and see which table owns it. **Browse table** runs a wider read; either query remains editable. Automatic inspection and browsing don't advance story. Relabel, move, or delete props with SQL; sprites, collision and interaction targets update together. Rack LEDs animate locally and stop when removed; reduced-motion mode uses a static light. Architecture alone is baked into the background.

### NPC behavior and state ownership

| State | Owner | Effect |
| --- | --- | --- |
| `id`, `name`, `job`, `avatar`, `x`, `y` | `world.npcs` | Stable ID; editable identity, avatar, and home position. Changing home relocates the NPC immediately. |
| `behavior`, `wander_radius`, `speed` | `world.npcs` | `idle` holds position; `wander` chooses random destinations around home within a radius of 16–192 units at 16–96 units/sec. Committed edits apply without a reload. |
| Current position, destination, facing, rest timer | Canvas runtime | Choose a random heading and distance, walk toward the destination, briefly rest, and choose another. Discard blocked targets. Avoid solids and stay inside the floor. No per-frame database writes. |
| Player in range (52 units measured between footprints) | Derived each frame | Pause movement so **Inspect <name>** can be used. It opens a prefilled lookup by ID; walking away resumes the previous destination. This never unlocks a checkpoint. |

`world.scene_objects` projects NPC rows into the renderer. `INSERT` spawns a new NPC, `DELETE` removes its motion and CTA, and reset restores seeds. Reload preserves settings but starts live positions at their saved homes. Moving temporarily is not a SQL edit. Example freeform edit:

```sql
UPDATE world.npcs SET behavior = 'idle', job = 'Console Operator' WHERE id = 'mara';
```

### Art sourcing

The documented original art in `../game_poc/public/assets/episode-01` supplies the architecture and individual prop sprites split from the composite. The original player sprite also supplies color-tinted NPC avatars until Gather avatars are cleared. No POC gameplay code, seeds, or scripts were used.

[Gather Town Assets Community listing](https://www.figma.com/community/file/1040459190315264917/gather-town-assets) displays CC BY 4.0 and points to upstream Gather mapmaking, which did not resolve. The design key is `lkywvI90DGmBSXtGekcdlw`; the previous POC export inventory identifies avatar nodes `2:126673` and `2:126709`. Figma MCP's Starter limit blocked new exports. Verify upstream rights and document source, node, author, license, and modifications before replacing the original placeholders with Gather avatars.

## 5. SQL offered by Zolom and private expectations

### Authored queries

These fill the script's SQL placeholders, with no extra query step. Zolom offers the first four reads and the lift update. For `inspect-elevators`, Zolom asks the player to write the query; the example below is implementation reference only. `current_database()` reports PGlite's actual database name; **Ground Floor** is the editor's app-owned label.

```sql
-- inspect-database: connection, tables, and columns in one run
SELECT current_database() AS connected_database, table_name, column_name
FROM information_schema.columns
WHERE table_schema = 'ground_floor'
ORDER BY table_name, ordinal_position;

-- list-desktops
SELECT * FROM ground_floor.desktops;

-- find-own-desktop: editor shows a bound player-name parameter
SELECT desktop_id, label
FROM ground_floor.desktops
WHERE operator_name = $1;

-- list-tables
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'ground_floor' AND table_type = 'BASE TABLE'
ORDER BY table_name;

-- inspect-elevators: example correct answer for tests, not prefilled
SELECT * FROM ground_floor.elevators;

-- operate-lift: one write sets both scripted fields
UPDATE ground_floor.elevators
SET door_state = 'closed', current_floor = 1
WHERE elevator_id = 'lift-01'
  AND door_state = 'open' AND current_floor = 0;
```

### Private SQL for expected results

Keep these reference queries in floor-owned content, never in the editor or dialogue. For reads, execute the relevant app-owned reference query under the same read permissions and transaction snapshot as the player's query, so catalog visibility and values agree. Compare typed values as an unordered multiset of rows on the expected fields. Use column labels (order-independent), ignore extra unambiguous columns, and reject missing or duplicate required labels, missing rows, or extra rows. A match uses values, not identical SQL. Bind trusted parameters independently of editor input. A reference failure leaves the beat pending; the player's successful query still shows its normal result.

```sql
-- inspect-database: expected connected database, Ground Floor tables and columns
SELECT current_database() AS connected_database, table_name, column_name
FROM information_schema.columns
WHERE table_schema = 'ground_floor' AND table_name IN ('desktops', 'elevators');

-- list-desktops: core fields for every desktop (not cosmetic placement)
SELECT desktop_id, label, operator_name FROM ground_floor.desktops;

-- find-own-desktop: exactly one row for the chosen player name
SELECT desktop_id, label FROM ground_floor.desktops WHERE operator_name = $1;

-- list-tables: all Ground Floor base tables
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'ground_floor' AND table_type = 'BASE TABLE';

-- inspect-elevators: required fields for every lift
SELECT elevator_id, label, door_state, current_floor FROM ground_floor.elevators;

-- operate-lift: app reads before and after the candidate write; no lesson SQL is replayed
SELECT * FROM ground_floor.elevators ORDER BY elevator_id;
```

On a fresh save named Riley, the own-desktop expectation is one tuple: `('desk-01', 'Intake Desk')`. The table-list expectation is two rows: `('desktops')` and `('elevators')`. For `inspect-elevators`, the reference rows must include `lift-01` at `0` and `lift-02` at `3`; reading an edited floor with those clues missing is not evidence for that beat. For `operate-lift`, verify that only `lift-01` changed among lift rows and that its only changes were `door_state: open → closed` and `current_floor: 0 → 1`. The final expectation and receipt are evaluated with the candidate state inside the write transaction, but completion is applied only after commit. An exploratory write can succeed without awarding the checkpoint. Missing required rows or lift state can be repaired with SQL or a confirmed reset; don't add a new story beat.

**Run lifecycle:** Use one worker runner for editor and authored queries. Constrain statement shape, permissions, execution time, result size, and scene size before exposing arbitrary SQL. Allow lesson metadata reads and keep engine metadata and mission state inaccessible. Execute writes in a worker-owned transaction; validate the candidate projection before commit, then read back the committed snapshot and reconcile handles. Update visuals, collisions, and anchors from committed state only. On rollback, keep the old scene; on worker loss or refresh failure near commit, reload persisted state rather than retrying the write or reseeding. If departure was not verified, do not claim it completed. Guard late replies by floor and generation. The lesson checks gate departure, not access to shared SQL editing.

## 6. Module ownership and build slices

| Slice | Path and change | Done when |
| --- | --- | --- |
| Room and viewport | `src/floors/` owns catalog, Ground Floor migration and seed. `src/engine/` owns Kaplay movement, object handles, collisions, and screen projection. `src/main.ts` and `src/ui/game.css` mount the viewport-filling shell. | Seeded room renders and is walkable. Movement, resize, and reload don't require a parallel map in code. |
| Furnish and explore | Extend the Ground Floor seed and approved asset manifest. Reuse the scene reconciler and add the generic inspect action. | All zones are walkable before the lesson; a live edit affects a prop's appearance, collision, or inspect CTA without altering progression. |
| Desk and server flow | `src/floors/ground-floor/` owns the transcript mapping, checkpoint records, and authored/reference SQL. `src/game/` owns the shared evaluator, floor lifecycle, and private progress. `src/ui/dialogue.ts` renders anchored text and actions. | **Run → Help Zolom → Open DB Editor** follows the transcript, with working keyboard controls and no new story gates. |
| SQL lesson | `src/db/` extends existing snapshot worker and client with bounded execution. `src/ui/sql-editor.ts` owns focus, draft, Run, and result display. | Real PGlite tests prove policy and limits before enabling editor SQL. All scripted reads work; equivalent correct queries advance. |
| Lift and exit | Ground Floor mission verifies the committed transition; engine projects door state and plays closure; session opens a minimal next-floor fixture using the same engine. | The near-lift run closes the correct lift and lands at the next floor. The other lift stays unchanged; no Episode 2 content is required. |

Keep floor-specific choices in the floor definition, not in the renderer, editor, or worker. Extend the existing snapshot decoder and reconciler; don't add a second scene engine.

## 7. Acceptance checks

- **Transcript:** Compare shipped text and event order against the supplied script. Only spelling, grammar, and punctuation may differ. No sign clue, identification exercise, boarding action, bonus dialogue, or extra SQL beat.
- **Viewport and focus:** Canvas touches all viewport edges at desktop and narrow sizes. Editor overlays the canvas without changing its size. Dialogue follows desktop, server, and lift through camera movement and resize; it does not overlap the editor when there's room, and disappears when its anchor is gone. Keyboard users can complete the same flow; typing `e` in the editor works normally.
- **Exploration:** Walk the loop from the desk to the server bay, break area, meeting area, and lift lobby before completing any SQL beat. Inspect the meeting board, relabel it, then delete it; its CTA updates and disappears with the row. Move the coffee table and verify the old route clears and the new collider blocks movement. Reload to confirm edits persist and no story checkpoint was awarded.
- **Real DB:** Verify seeds, catalog results, both elevator rows, bound operator lookup, allowed reads/writes and denied access outside the permitted data. Committed lift updates appear in the scene; failed writes do not. Reopen preserves edits and does not reseed.
- **Progress and exit:** Equivalent SQL (reordered rows/columns or an extra column) earns the same checkpoint; partial results and early, distant, or stale runs don't. Reload resumes the next unlocked beat. The scripted near-lift write changes `open / 0` to `closed / 1` in one commit and triggers one transition after closure. The third-floor lift remains unchanged. Verify interruption after world commit but before progress save recovers from the receipt without replaying SQL. Confirmed Ground Floor reset restores only that floor and its progress.
