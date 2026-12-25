import { PGlite } from '@electric-sql/pglite'
import world from '../../src/db/migrations/001_world.sql?raw'
import kinds from '../../src/db/migrations/002_kinds.sql?raw'
import ground from '../../src/floors/ground-floor/001_ground_floor.sql?raw'
import expansion from '../../src/floors/ground-floor/002_expansion.sql?raw'
import annex from '../../src/floors/ground-floor/003_annex.sql?raw'
import threeDimensions from '../../src/floors/ground-floor/004_three_dimensions.sql?raw'
import alignment from '../../src/floors/ground-floor/005_fixture_alignment.sql?raw'
import expansionSeed from '../../src/floors/ground-floor/seed-expansion.sql?raw'
import annexSeed from '../../src/floors/ground-floor/seed-annex.sql?raw'
import layout from '../../src/floors/ground-floor/layout-3d.sql?raw'

const groundSeed = `INSERT INTO world.objects (id, kind, label, x, y, width, height, layer, solid, asset_key, cta_key) VALUES
('player', 'player', 'Player', 456, 310, 32, 40, 20, false, 'player', NULL),
('server-01', 'terminal', 'Database Server', 156, 328, 86, 56, 10, true, 'server', 'open-db-editor'),
('board-01', 'sign', 'Meeting in Progress', 1000, 392, 140, 33, 10, false, 'board', 'inspect-prop');
INSERT INTO ground_floor.elevators
    (elevator_id, label, x, y, width, height, layer, solid, cta_key, door_state, current_floor)
VALUES
    ('lift-01', 'Ground Floor Lift', 964, 91, 100, 123, 10, true, 'operate-lift', 'open', 0),
    ('lift-02', 'Other Lift', 1108, 91, 100, 123, 10, true, NULL, 'closed', 3);
INSERT INTO ground_floor.desktops
    (desktop_id, label, x, y, width, height, layer, solid, cta_key, operator_name)
VALUES
    ('desk-01', 'Intake Desk', 459, 189, 104, 83, 10, true, 'desktop-contact', 'Riley'),
    ('desk-02', 'Dispatch Desk', 611, 189, 104, 83, 10, true, NULL, 'Nora'),
    ('desk-06', 'Facilities Desk', 763, 431, 104, 83, 10, true, NULL, 'Ivo');`

export async function seedVersionSevenGroundFloor(saveId: string) {
  const db = await PGlite.create(`idb://abaddon/${saveId}/ground-floor`)
  try {
    await db.exec(`CREATE SCHEMA abaddon_internal;
      CREATE TABLE abaddon_internal.schema_migrations (version integer PRIMARY KEY);`)
    for (const sql of [
      world,
      kinds,
      ground,
      groundSeed,
      expansion,
      expansionSeed,
      annex,
      annexSeed,
      threeDimensions,
      layout,
      alignment,
    ])
      await db.exec(sql)
    await db.exec(`INSERT INTO abaddon_internal.schema_migrations
        SELECT generate_series(1, 7);
      UPDATE ground_floor.desktops SET x = 520, y = 1200 WHERE desktop_id = 'desk-02';
      DELETE FROM ground_floor.desktops WHERE desktop_id = 'desk-06';
      UPDATE ground_floor.elevators SET label = 'Riley Lift' WHERE elevator_id = 'lift-01';`)
  } finally {
    await db.close()
  }
}
