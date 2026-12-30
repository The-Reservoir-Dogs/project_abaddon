import { PGlite } from '@electric-sql/pglite'
import world from '../../src/db/migrations/001_world.sql?raw'
import kinds from '../../src/db/migrations/002_kinds.sql?raw'
import objectIds from '../../src/db/migrations/003_object_ids.sql?raw'
import authored from '../../src/floors/ground-floor/authored.sql?raw'

const files = import.meta.glob<string>('../../src/floors/ground-floor/0*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const steps = Object.keys(files)
  .sort()
  .filter((path) => !/\/02[2-9]_/.test(path))
  .map((path) => files[path])
const idDefaults = files['../../src/floors/ground-floor/022_id_defaults.sql']

const worldRows = `
INSERT INTO world.objects (id, kind, x, y, width, height, layer, label, solid, asset_key, cta_key, rotation) VALUES
('board1', 'prop', 880, 200, 140, 16, 10, 'Meeting in Progress', true, 'wall-light-panel', 'inspect-prop', 0),
('player', 'player', 144, 536, 32, 40, 20, 'Player', false, 'player', NULL, 0),
('rack1', 'prop', 540, 880, 50, 66, 10, 'Server Rack', true, 'server-rack', NULL, 0),
('rack2', 'prop', 540, 956, 50, 66, 10, 'Server Rack', true, 'server-rack', NULL, 0),
('rack3', 'prop', 540, 1032, 50, 66, 10, 'Server Rack', true, 'server-rack', NULL, 0),
('rack4', 'prop', 840, 880, 50, 66, 10, 'Server Rack', true, 'server-rack', NULL, 0),
('rack5', 'prop', 840, 956, 50, 66, 10, 'Server Rack', true, 'server-rack', NULL, 0),
('rack6', 'prop', 840, 1032, 50, 66, 10, 'Server Rack', true, 'server-rack', NULL, 0),
('server1', 'terminal', 48, 700, 86, 56, 10, 'Database Server', true, 'server', 'open-db-editor', 0);
INSERT INTO world.npcs (id, name, job, x, y, avatar, behavior, wander_radius, speed) VALUES
('npc1', 'Jules', 'Service Operator', 240, 250, 'teal', 'wander', 120, 41),
('npc2', 'Ivo', 'Facilities Attendant', 1320, 880, 'violet', 'wander', 150, 42),
('npc3', 'Nora', 'Dispatch Operator', 120, 604, 'teal', 'wander', 110, 45),
('npc4', 'Rowan', 'Records Clerk', 640, 240, 'amber', 'wander', 96, 48),
('npc5', 'Mina', 'Operations Operator', 300, 540, 'violet', 'wander', 115, 38);
INSERT INTO ground_floor.desktops (label, solid, cta_key, desktop_id, operator_name, mission_id) VALUES
('Dispatch Desk', true, NULL, 'desk2', 'Nora', 'dispatch-routes'),
('Facilities Desk', true, NULL, 'desk6', 'Ivo', 'facility-checks'),
('Intake Desk', true, 'desktop-contact', 'desk1', 'Riley', 'intake-queue'),
('Operations Desk', true, NULL, 'desk3', 'Mina', 'uptime-report'),
('Records Desk', true, NULL, 'desk5', 'Rowan', 'records-audit'),
('Service Desk', true, NULL, 'desk4', 'Jules', 'service-tickets');
INSERT INTO ground_floor.desktop_placements (desktop_id, x, y, width, height, layer) VALUES
('desk1', 190, 440, 104, 83, 10),
('desk2', 280, 660, 104, 83, 10),
('desk3', 296, 600, 80, 56, 10),
('desk4', 150, 150, 104, 83, 10),
('desk5', 560, 150, 104, 83, 10),
('desk6', 900, 320, 104, 83, 10);`

export async function openVersionTwentyFour(saveId: string) {
  const db = await PGlite.create(`idb://abaddon/${saveId}/ground-floor`)
  await db.exec(`CREATE SCHEMA abaddon_internal;
    CREATE TABLE abaddon_internal.schema_migrations (version integer PRIMARY KEY);`)
  for (const sql of [world, kinds, ...steps, objectIds, idDefaults])
    await db.exec(sql)
  await db.exec('TRUNCATE world.objects')
  await db.exec(
    authored.slice(0, authored.indexOf('INSERT INTO ground_floor.props')),
  )
  await db.exec(
    'UPDATE ground_floor.elevator_placements SET x = 1288, y = 680, width = 100, height = 123',
  )
  await db.exec(worldRows)
  await db.exec(
    'INSERT INTO abaddon_internal.schema_migrations SELECT generate_series(1, 24)',
  )
  return db
}
