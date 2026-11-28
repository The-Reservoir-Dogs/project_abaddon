# Abaddon — Floor 1 scaffold LLD

Implement one reusable Three.js engine, not a custom renderer per floor. A floor is a database plus a manifest and seed data. Opening it renders its records. Editing those records updates the live canvas. Floor 1 proves this with Zolom's desktop, a terminal, signs, lifts, and a movable player. A minimal Archives fixture proves the same engine can load another floor without changing renderer, editor, or SQL runner code.

Design authority: [engine plan](ABADDON_ENGINE_PLAN.md) for project-wide decisions; [Floor 1 script](ABADDON_FLOOR_1.md) for story beats and example queries. This LLD specifies implementation, not files already present.

## 1. Proposed folder structure

```text
project_abaddon/
├── .agents/skills/abaddon-engine/SKILL.md
├── docs/
│   ├── ABADDON_HLD.md
│   ├── ABADDON_ENGINE_PLAN.md
│   ├── ABADDON_FLOOR_1.md
│   └── ABADDON_FLOOR_1_LLD.md
├── package.json / package-lock.json
├── index.html / vite.config.ts / tsconfig.json / playwright.config.ts
├── public/assets/                 # registered original/cleared GLBs, no baked editable props
├── src/
│   ├── main.ts                    # wires layers and starts game
│   ├── game/
│   │   ├── session.ts              # enter floor, route runs, reset, teardown
│   │   └── progress.ts             # private save/progress, not queryable by players
│   ├── engine/
│   │   ├── world.ts                # snapshot types and runtime decoder
│   │   ├── reconcile.ts            # compare snapshots, emit add/update/remove
│   │   ├── canvas.ts               # Three.js setup, object handles, camera/anchor coords
│   │   ├── object-kinds.ts         # renderer + behavior registration by kind
│   │   └── input.ts                # movement and gameplay/editor input routing
│   ├── db/
│   │   ├── protocol.ts             # typed worker messages and SQL results
│   │   ├── floor-client.ts         # worker lifecycle, request IDs, deadlines
│   │   ├── sql.worker.ts           # reused PGlite runner; transactions/snapshot reads
│   │   ├── sql-policy.ts           # supported statement rules and execution limits
│   │   └── migrations/001_world.sql
│   ├── floors/
│   │   ├── catalog.ts              # registers floor manifests; no renderer branching
│   │   ├── floor-01/
│   │   │   ├── manifest.ts         # ID, title, asset keys, SQL files, optional mission
│   │   │   ├── 001_ground_floor.sql # tables, scene projection, grants
│   │   │   ├── seed.sql            # initial objects and typed gameplay rows
│   │   │   ├── dialogue.ts         # opening text and named action IDs
│   │   │   └── mission.ts          # Floor 1 rules and guided queries
│   │   └── floor-02/
│   │       ├── manifest.ts         # minimal Archives fixture
│   │       └── seed.sql            # uses shared world tables and projection
│   └── ui/
│       ├── sql-editor.ts            # accessible overlay, focus, result and error view
│       ├── dialogue.ts              # CTA-anchored DOM bubble
│       └── game.css                # canvas shell and overlays
└── tests/
    ├── unit/                       # reconcile, input, mission rules
    ├── integration/                # real DB migration, SQL, isolation, recovery
    └── e2e/                        # Playwright keyboard/canvas/story flows
```

Use TypeScript strict mode and Vite. Start with a native textarea and positional result grid; Monaco is an editor implementation detail, not an engine dependency. Reuse the worker/protocol from `../sql_engine` as described in the engine plan, not its App or sample seed. No game POC code. Use the cleared Hoodie player GLB and separate Blockbench GLBs or primitives for objects.

**Dependency rules:** `game/` coordinates `db/`, `engine/`, `ui/` and floor definitions. `db/` and `ui/` use typed contracts, not Three.js internals. `engine/` does not import `floors/`, DOM UI, or database code. Floor missions consume snapshots and events, return effects, and do not directly mutate canvas or run DB calls. SQL migrations are trusted app assets; they are not player queries.

## 2. Data model and scene contract

### Floor identity and setup

- `FloorManifest` has stable `id`, display `title`, registered asset definitions, ordered SQL migrations, seed SQL, and optional mission. Use `catalog.ts` as the only registration point. Floor ID plus save slot selects a distinct PGlite store; never take either value from player SQL. Camera/UI preferences and private mission progress live outside floor databases.
- On first open, apply shared then floor-specific migrations, install approved asset keys, and seed in a transaction. Bind the chosen player name in the trusted setup path. Record applied migration versions and seed completion in protected metadata. On reopen, apply only pending migrations; never rerun the seed over edits. A failed migration leaves the previous save intact and blocks entry with an error.

### Tables and ownership

| Owner | Fields and rules | What it draws |
| --- | --- | --- |
| `world.objects` | `id` stable text primary key; `kind` restricted to `player`, `terminal`, `sign`, `wall`, or `prop`; desktops and lifts use their typed tables; `x`, `y`, `width`, `height`, `layer` bounded integers; `asset_key` from the floor asset catalog (nullable for shapes); `label`; `solid` defaults to `false`; optional `cta_key` from registered actions | Player, console, sign, wall, and generic props. Seed pickable objects, collisions and CTA sources here, not in map code. |
| `ground_floor.desktops` | `desktop_id` PK, common placement/presentation columns, `operator_name` unique, desktop-specific defaults | Desktop plus label and interaction anchor. |
| `ground_floor.elevators` | `elevator_id` PK, common placement/presentation columns, `current_floor` constrained to campaign range | Lift and floor indicator; registered behavior uses `current_floor`. |
| `world.scene_objects` | Trusted view projecting all object tables to the **same** scene row shape. Default view reads `world.objects`; Floor 1 extends it with `UNION ALL` branches for desktops and lifts. | The only scene read query. No copies, triggers or manual synchronization between lesson tables and world rows. |

Each object has **one owning row**. The typed Floor 1 tables keep the lesson's readable `SELECT` and `UPDATE` queries; the engine never needs to know those table names. Use a constant `source` for each view branch. Identity is `(source, id)` within a floor, so duplicate IDs in different tables or floors do not collide. IDs are not updateable via player grants; deleting and inserting creates/removes an object. Shared SQL checks cover geometry, label length, and approved asset/action keys. Validate the entire projected snapshot for a candidate write before commit, so no accepted write leaves an unrenderable scene. Null CTA means no interaction. Limit player avatar count to one per floor (partial unique index on player kind); deletion is valid.

World columns represent editable gameplay state; art files and animation frames are not records. Visible props and structural geometry that players can change must not be painted into the background. `current_floor` drives the lift indicator immediately; mission success depends on a separate check. Read model examples:

```ts
// Conceptual contracts; identifiers and attrs are runtime-validated, not casts.
type ObjectKind = 'player' | 'desktop' | 'elevator' | 'terminal' | 'sign' | 'wall' | 'prop';

type SceneObject = {
  source: string;
  id: string;
  x: number; y: number; width: number; height: number; layer: number;
  assetKey: string | null;
  label: string;
  solid: boolean;
  ctaKey: string | null;
} & (
  | { kind: 'elevator'; attrs: { currentFloor: number } }
  | { kind: Exclude<ObjectKind, 'elevator'>; attrs: null }
);

type FloorSnapshot = {
  floorId: string;
  generation: number; // changes on switch/reset/reopen
  revision: number;   // monotonic within generation
  objects: readonly SceneObject[];
};
```

Validate kind-specific attributes at the storage boundary. Decode worker messages and snapshots once, before rendering. Fail visibly on incompatible data rather than silently dropping rows. Project `null` attributes for simple kinds; do not add a general-purpose JSON behavior interpreter. A floor can add descriptive columns with no renderer changes; a new attribute that changes behavior needs an explicit mapping and test.

### Examples: data-only changes

```sql
INSERT INTO world.objects (id, kind, x, y, width, height, label)
VALUES ('notice-01', 'sign', 480, 320, 80, 24, 'Archives upstairs');

UPDATE world.objects SET x = 520, label = 'Lobby closed'
WHERE id = 'notice-01';

DELETE FROM world.objects WHERE id = 'notice-01';
```

Run each statement separately. The scene gains, changes, and loses the same object without reloading. To add a floor using existing kinds: register a manifest, approved assets, and seed data. Reuse the default scene view if the floor has only generic objects; add a floor-owned migration/view branch if it introduces a typed table. No changes to the shared canvas, editor, runner, or router.

## 3. Runtime lifecycle

### Boot, enter, and reconcile

1. `main.ts` wires the session, DB client, canvas, and overlays. Session opens Floor 1; controls show loading until the worker returns a valid snapshot.
2. `reconcile.ts` compares snapshots by `(source, id)`. Emit removals, updates, then additions. `canvas.ts` owns one handle per object, including its Three.js object, collider, interaction target, and cleanup. Update changed fields only. If kind changes, destroy and recreate the handle under that key. Map row `x/y` to world `X/Z`, with `width/height` as the footprint; model elevation and depth testing are renderer concerns, not new saved fields.
3. For the scaffold, read a full bounded snapshot after each successful write, not each animation frame. A successful read alone never rebuilds the scene. Snapshot changes update visuals, collisions, labels and CTA anchors together. Deleting the active anchor closes its bubble; deleting a collider removes its blocker in the same reconciliation.
4. Player row owns authored position/appearance. Walking uses transient runtime position, not per-frame DB writes. Unchanged player coordinates in a fresh snapshot do not reset movement. For writes, compare previous and committed player row coordinates; if coordinates differ, snap to the committed coordinates and clear velocity. For scaffold re-entry/reload use the stored position as spawn, not the last walk position. If player row is deleted, disable movement, keep camera/editor/reset usable, and resume when a valid player is inserted.

### Run SQL, failure, transition

1. `session.run(sql, params?)` captures the active floor and generation, allows one in-flight query at a time, and sends a request ID. Display the captured floor in the editor. Route editor, query blocks when added, and authored lesson queries through the same runner and permissions. Only app-authored parameter values come from trusted game state.
2. Worker enforces one supported `SELECT`, `INSERT`, `UPDATE`, or `DELETE`, checks statement shape with a supported parser, and runs under a restricted role. Allowed inputs include required lesson reads of schema metadata; migrations, engine metadata, session control, and host access aren't player features. Bound time, output bytes/rows and scene size; result slicing after materialization is not enforcement. Prove guardrails on actual PGlite before enabling arbitrary editor writes.
3. Write path: execute in a worker-owned transaction, validate the candidate scene projection (including row budget), commit, then read back the persisted scene snapshot on the same worker. Return either `result` with snapshot, `error` for a rejected/rolled-back statement, or `committed-refresh-failed` if a committed write can't be read back. Session keeps last known scene and offers Refresh in that last case. Worker loss near commit means unknown outcome: reopen persisted store and refresh, never retry automatically or reseed.
4. Only apply results from the active request's floor and generation; ignore stale replies. Pass applicable committed snapshots to missions after reconciliation. Floor switch disposes old scene and anchors, then mounts the new snapshot. Confirm reset separately, serialize against pending edits, restore only that floor's seed and dependent mission state, and invalidate old responses. If reset and private progress cannot be committed together, record pending reset in private storage and finish or recover it on reopen before accepting queries.

## 4. Input and Floor 1 mission

- **Input:** The playable slice adds a third-person follow camera, mouse look, and camera-relative movement with keyboard and gamepad controls. Release mouse capture when opening DOM controls. `E` opens bottom editor anywhere in gameplay; terminal CTA may open/prefill but never grants access. Don't catch `E` in editable controls or while repeating. Editor captures typing, pauses movement input, supports Run and Ctrl/Cmd+Enter, and returns focus on close. Add visible open/close controls, floor label, status and readable results/errors. Don't inject SQL output or row labels as HTML.
- **Dialogue:** Render a DOM bubble from a named CTA and live object key. `canvas.ts` provides world-to-overlay anchor coordinates, taking camera, viewport scaling and canvas offsets into account. Reposition on object/camera/viewport changes, clamp or flip near edges without losing pointer, and dismiss if source goes away or offscreen. First CTA is the intake desktop; later anchors are terminal and maintenance lift. Dialogue actions are registered commands, never executable code from rows or text.
- **Mission:** `mission.ts` advances on typed events: opening CTA → help accepted → desk found → correct lift identified → boarded → lift update verified → Floor 2. Keep the confirmation steps outside editable rows. Result checks compare required values to trusted current floor facts, not text or hardcoded labels; descriptive metadata reads need not be progression gates. Use bound player name for guided desk lookup. Only assess lift departure after a committed state change from `1` to `2` on the boarded maintenance lift in the ready state; pre-existing edits do not qualify. Invalidate boarding if the lift is removed or no longer present and offer recovery/reset if required state was changed. Other lifts stay independent. Adapt the old proximity/write-gating story lines during implementation; general DML stays available throughout.

## 5. Build order and verification

| Mergeable slice | Evidence required |
| --- | --- |
| Scaffold + DB spike | Typecheck/build. Two persistent PGlite stores with same IDs but different values; permissions, results bounds and timeout behavior verified. No player write UI until this passes. |
| Shared world + Floor 1 data | Migration idempotence on reopen, snapshot decoder, stable identity; seeded player, desk, terminal, sign and lifts render from records. Real DB tests verify typed table updates project correctly. |
| Editor + reconciliation | `E` away from terminal, focus round trip, live insert/update/delete of a solid prop and CTA, no reset on harmless write, failed query leaves old scene. Recovery tests cover commit with failed refresh and stale results after switch/reset. |
| Story + minimal Archives | Desktop bubble moves with camera/resize and closes on deletion; equivalent lesson queries work; early edits don't trigger transition; clean guided lift moves to the Archives, freight data stays intact. Reload preserves edits; resetting one floor doesn't touch another. |

Keep modules grouped by what changes together. To change dialogue, edit `floors/floor-01/dialogue.ts`. To change floor layout, edit its seed (new saves) or add a migration for existing saves. To change a shared affordance, edit its one owning module (`ui/sql-editor.ts` for editor layout, `engine/input.ts` for hotkeys). To add a new reusable object kind, update its storage validation, scene contract, registry and tests; don't branch on a floor ID. Avoid generic ECS, plugin loader, event bus, or script language until actual requirements justify them.
