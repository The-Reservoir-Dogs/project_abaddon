---
name: abaddon-engine
description: Apply Project Abaddon's architecture, maintainability, and shipping rules when planning, implementing, reviewing, or shipping code in this repo, including semi-2D Three.js gameplay, floor databases, SQL editing, and mission content.
---

# Project Abaddon engine

For non-trivial coding work, pair this skill with [Karpathy Guidelines](../karpathy-guidelines/SKILL.md). Use **Zolom** in new copy.

This skill defines the semi-2D target. Inspect the current implementation before describing behavior; it still uses the previous third-person view until migrated.

## Reuse boundaries

- Reuse the worker runner and protocol from `../sql_engine`; adapt its in-memory execution, result limits, and destructive timeout reset before allowing player writes.
- Use `../game_poc/episode-3d/art` for art only. Do not reference or port POC game code, tests, or seeds. Author models in Blockbench, keep editable `.bbmodel` sources, and export `.glb` for Three.js. Check that assets read clearly from the overhead view. Keep mutable objects separate from the static shell; confirm redistribution rights before importing third-party art.

## World and SQL

- Build the overhead semi-2D view in Three.js, with 3D assets. Use floor `x/y` and `width/height` for placement and footprints. Movement, collision, and interaction range stay on that 2D plane; model elevation and occlusion stay in the renderer. Preserve saved coordinates and do not use `layer` as elevation.
- Use a separate game database per floor, not one campaign database partitioned by schema. Bind player queries to the floor occupied when Run is pressed; never let SQL select another game's or floor's database.
- Make floor records authoritative for every canvas object's gameplay state. Each field has one owner; use a stable `world.scene_objects` projection for generic objects and typed floor tables. Seed the scene from records, never from a parallel hardcoded map. Assets, rendering rules, and transient animation frames can live in code.
- Support player `SELECT` and DML (`INSERT`, `UPDATE`, `DELETE`) from anywhere on the current floor. A valid inserted object appears without a code change; updates change existing objects; deletes remove visuals, collisions, and interaction targets. Use stable keys and render only committed data. No reload needed.
- Use one common SQL runner. Treat player SQL and row values as untrusted. Keep floor databases isolated from each other and from saves, mission progress, host capabilities, and external data. Restrict player execution to supported reads and DML on allowed gameplay data, bound execution and output, and use schema constraints for valid world records. Bind parameters for app-generated queries.
- Keep tutorial progression separate from world editing. Store checkpoint definitions with floor content and completions in private saves. Match SQL by results or committed state, not query text; never expose grading or expected outputs in gameplay. Experimental edits must not auto-complete locked checkpoints. Provide a clearly confirmed floor reset and a recovery path if players delete required objects.

## Canvas and controls

- Keep the overhead view oriented to the floor. Keyboard and gamepad move along floor axes without mouse look or camera turning. Keep paths, interaction targets, and gameplay state cues legible from that view.

- World canvas is primary. Show SQL editor as a bottom overlay; `E` opens it from anywhere in gameplay, independent of distance to a terminal. Do not intercept typing in focused controls. Restore gameplay focus on close. Keep a keyboard-accessible open button.
- Anchor Zolom dialogue to the active in-world CTA. First scene anchors to the player desktop; later scenes use the active terminal, lift, or other CTA. Update the anchor when the object, viewport, or view position changes; keep the bubble readable and pointing at its source. Dismiss it when its source disappears or the floor changes. Never pin dialogue to the top right.

## Folder structure and maintenance rules

| Location                   | Owns                                                                             |
| -------------------------- | -------------------------------------------------------------------------------- |
| `src/main.ts`, `src/game/` | App wiring; floor lifecycle, routing and private progress                        |
| `src/engine/`              | Scene contract, reconciliation, Three.js handles, kind registry, and input routing |
| `src/db/`                  | Worker, typed protocol, SQL policy, storage and shared migrations                |
| `src/floors/`              | Catalog and per-floor manifest, migrations, seed, dialogue, and mission          |
| `src/ui/`                  | SQL editor and DOM dialogue overlays                                             |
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
