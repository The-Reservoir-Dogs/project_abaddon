---
name: abaddon-engine
description: Apply Project Abaddon's architecture, maintainability, and shipping rules when planning, implementing, reviewing, or shipping code in this repo, including first-person Three.js gameplay, floor databases, SQL editing, and mission content.
---

# Project Abaddon engine

For non-trivial coding work, pair this skill with [Karpathy Guidelines](../karpathy-guidelines/SKILL.md). Use **Zolom** in new copy.

Inspect the current implementation before describing behavior.

## Reuse boundaries

- Reuse the worker runner and protocol from `../sql_engine`; adapt its in-memory execution, result limits, and destructive timeout reset before allowing player writes.
- Use `../game_poc/episode-3d/art` for art only. Do not reference or port POC game code, tests, or seeds. Author models in Blockbench, keep editable `.bbmodel` sources, and export `.glb` for Three.js. Check that assets read clearly from the first-person camera. Keep mutable objects separate from the static shell; confirm redistribution rights before importing third-party art.

## World and SQL

- Render the 3D world from the player’s eye level in Three.js. Use floor `x/y` and `width/height` for placement and footprints. Movement, collision, and interaction range stay on that 2D plane; model elevation and occlusion stay in the renderer. Preserve saved coordinates and do not use `layer` as elevation.
- Support player `SELECT` and DML (`INSERT`, `UPDATE`, `DELETE`) from anywhere on the current floor. A valid inserted object appears without a code change once its asset and placement are committed. Updates change existing objects; deletes remove visuals, collisions, and interaction targets. Use stable keys in the short [object ID format](../../../docs/plan.md#object-ids) (`npc1`, `desk1`) and render only committed data. No reload needed.
- Use one common SQL runner. Treat player SQL and row values as untrusted. Restrict player execution to supported reads and DML on allowed floor data, bound execution and output, and use schema constraints for valid world records. Bind parameters for app-generated queries.
- Match checkpoints by query results or committed state, not query text. Experimental edits must not auto-complete locked checkpoints. Provide a clearly confirmed floor reset and a recovery path if players delete required objects.

## Database boundaries

This is the target design. See the [README](../../../README.md#how-the-current-build-works) for current behavior.

1. **Floor databases — world state.** Keep one database per floor per save, not one campaign database partitioned by schema. Bind player SQL to the floor occupied when Run is pressed. Typed asset tables hold only IDs and attributes in the [asset specs](../../../docs/assets/). Separate placement records hold position and size (`x`, `y`, `width`, `height`) and reference asset rows by stable ID. Use real foreign keys to the relevant asset table in the same floor database; deleting an asset removes its placement, while deleting a placement need not delete the asset. The stable `world.scene_objects` view combines placement and asset state for the renderer. Seed both from records, not a parallel hardcoded prop map. Models, rendering rules, and transient animation can live in code. Building-wide events are coordinated by game code, not by letting floor SQL reach other stores.
2. **Gameplay database — authored rules.** Ship mission and milestone definitions, dialogue and guidance, checkpoint criteria, object-to-mission bindings, and unlock order here. It is read-only to the running game and unavailable to player SQL. Only present active guidance and feedback, not grading criteria or expected outputs. This is an app boundary, not a promise of secrecy against browser inspection. Author definitions with floor content; use stable IDs to refer to them across stores, not cross-database foreign keys.
3. **Player save database — per-save state.** Keep the current floor, active and completed milestones and missions, and resume state here. Player SQL cannot access it. Store committed world edits only in the floor databases during play. For transfer, export one versioned `.sql` file containing progress and committed floor state together; do not include the authored gameplay database or DB internals. A progress-only export could resume a mission in a world that no longer matches the save.

### World and mission lifecycle

- Use separate placement tables keyed by the asset ID when a floor allows one placement per asset. For example, [desktop placement](../../../docs/assets/desktop_workstation.md#example-placement) uses a real foreign key. Do not emulate foreign keys with an asset type and an unchecked ID. A placement is required for rendering, collision, or interaction; an asset row can exist without placement.
- When a player acts, the game evaluates the active checkpoint against query results or committed floor state. The gameplay database defines what unlocks next; the player save records the result. Resolve object bindings by floor and stable asset ID. If a bound asset or placement is missing, do not advance the mission and offer the floor recovery path.
- Keep floor reset separate from save import. A confirmed floor reset restores that floor's authored defaults and reconciles affected player progress; it does not rewrite mission definitions or reset unrelated floor databases.

### SQL save transfer

- Offer **Export Save** and **Import Save** outside the gameplay SQL editor. Show save details and compatibility before importing. Import into a new slot by default; require explicit confirmation to replace an existing save.
- Treat the SQL file as data, not a script to execute. Accept only the game's versioned format with allowlisted tables and literal values. Validate IDs, references, size, and supported versions; rebuild records with parameterized writes. Reject malformed or unsupported files without changing active saves.
- Finish in-flight writes before exporting and pause updates until progress and floor snapshots are captured. Stage imported progress and floor data together. Make the imported slot available only after validation, any supported migrations, and all writes succeed.

### Upgrade from existing saves

- Migrate existing floor databases in place: backfill placement from current asset rows before removing mixed-in geometry fields. Preserve stable IDs, saved geometry, player edits, and the `world.scene_objects` contract. Do not reintroduce deleted seed records.
- Move existing completion and resume state into the player save database using versioned migrations. Keep old progress readable until the new save has been validated and written. Do not silently start a new game if migration fails.
- Verify an upgrade from an edited save and an export/import round trip in a fresh browser profile. Check that imported deletions stay deleted, the active mission resumes against the restored world, and a corrupt file leaves the active save unchanged.

## Canvas and controls

- Keep the first-person camera at eye level above the centre of the player’s footprint (`src/engine/canvas.ts`, `src/engine/first-person.ts`). WASD and the left stick move relative to camera yaw, Shift runs, Q/C turns left or right, and the mouse or the right stick looks around. Clicking the world locks the pointer, dragging is the fallback when the lock is refused, and menus, dialogs and the SQL editor release it. Keep paths, interaction targets, and gameplay state cues legible from that view.

- World canvas is primary. Show SQL editor as a bottom overlay; `E` opens it from anywhere in gameplay, independent of distance to a terminal. Do not intercept typing in focused controls. Restore gameplay focus on close. Keep a keyboard-accessible open button.
- Show dialogue as a subtitle at the bottom centre, one line at a time, above the SQL editor when it is open. Guide the player with the objective tracker at centre-right and the minimap route, not labels or waypoints in the world. Mark only the nearest object in interaction range, with an `i` icon. The mission `anchors` record is the guidance target; show only its room until the player enters it. When the target is missing, replace the objective with the recovery path.

## Folder structure and maintenance rules

| Location                   | Owns                                                                             |
| -------------------------- | -------------------------------------------------------------------------------- |
| `src/main.ts`, `src/game/` | App wiring; floor lifecycle, routing, private gameplay rules and save lifecycle   |
| `src/engine/`              | Scene contract, reconciliation, Three.js handles, kind registry, and input routing |
| `src/db/`                  | Worker, typed protocol, SQL policy, database storage, migrations and save format   |
| `src/floors/`              | Catalog and per-floor manifests, migrations, seeds, authored dialogue and missions |
| `src/ui/`                  | SQL editor, DOM dialogue overlays, save import and export controls                                             |
| `public/assets/`, `tests/` | Cleared art; unit, real DB integration, and browser tests                        |

- Trace callers, tests, and data contracts before editing; fix the root cause in the owning module. Keep SQL out of Three.js code, Three.js calls out of DB/UI modules, and floor-specific branches out of shared engine code. Floor missions consume events/snapshots and return effects instead of calling renderer or DB directly.
- Give each rule and piece of state one source of truth. Reuse existing modules and extension points before adding a file, wrapper, config flag, or dependency. Keep feature-only code local; share logic only when callers must follow the same rule. Do not make unrelated changes to shrink a file or prepare for hypothetical features.
- Keep worker messages, scene projections, object IDs, and saved data contracts stable. A floor-specific change should stay in floor content and its tests unless it needs a real shared capability. If a change must cross boundaries, name the affected consumers and verify each changed contract instead of copying logic across layers.
- Do not add code comments, including TODOs, explanatory notes, or commented-out code. Use clear names, types, and tests to express intent. Do not create Markdown files unless the developer explicitly asks for them. Report assumptions, caveats, and follow-ups in the reply.
- Add floors using the catalog, manifests, assets, and seed records. Reuse registered kinds; introduce a new kind only when data cannot express the behavior. Don't add a generic ECS, event bus, script language, or plugin loader for the scaffold.
- Match existing formatting and use the repo's formatter when configured. Prefer descriptive names, early returns, and small focused functions over dense one-liners.
- Keep strict TypeScript and use runtime validation at DB/worker boundaries. Reconcile by stable identity; each handle owns and cleans up its visuals, collision, and CTA. Guard late replies by floor and generation.
- Use versioned migrations for existing saves and seeds for new saves. Never silently reseed on load or timeout. Verify a second floor works through the same engine before expanding campaign content.

## Lean red–green TDD

- For new behavior or a bug fix, add the smallest test that demonstrates it. Run it and confirm it fails for the intended reason (**red**), implement the minimum fix and rerun (**green**), then refactor with tests passing.
- Put pure rules in `tests/unit/`, real database/worker and persistence contracts in `tests/integration/`, and only critical player flows in `tests/e2e/`. Name files after the feature or contract they protect. Test at the lowest layer that proves the behavior; don't repeat lower-layer assertions in browser tests.
- Test observable behavior, failure paths that matter, and known regressions. Skip tests for wiring, constants, styling details, and framework behavior. Keep fixtures small and next to their tests unless genuinely shared.
- When removing a feature or code path, delete tests, assertions, fixtures, and helpers that only supported it in the same change. Keep tests for surviving contracts; don't rewrite obsolete tests just to preserve test count.

## Before shipping

- Inspect the full task diff. Keep unrelated changes out; preserve existing work. Run `npm run typecheck`, the repo's formatting check if configured, and tests for the affected layer. Before shipping runtime changes, run `npm test` and `npm run build`. For hosting changes, also verify the built site at the configured base path using the hosting workflow's preview checks.
- Verify upgrades from existing saves for schema or persistence changes. Don't bypass validation, weaken tests, or reset data to make checks pass. Report exact checks run and anything blocked or skipped. Commit, push, merge, or deploy only when authorized.
