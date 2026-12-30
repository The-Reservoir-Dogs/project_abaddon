import { PGlite, type Transaction } from '@electric-sql/pglite'
import {
  floorCatalog,
  groundFloor,
  playerName,
  secondFloor,
} from '../floors/catalog.ts'
import worldMigration from './migrations/001_world.sql?raw'
import kindsMigration from './migrations/002_kinds.sql?raw'
import objectIds from './migrations/003_object_ids.sql?raw'
import expansion from '../floors/ground-floor/002_expansion.sql?raw'
import expansionSeed from '../floors/ground-floor/seed-expansion.sql?raw'
import annex from '../floors/ground-floor/003_annex.sql?raw'
import annexSeed from '../floors/ground-floor/seed-annex.sql?raw'
import threeDimensions from '../floors/ground-floor/004_three_dimensions.sql?raw'
import layout3d from '../floors/ground-floor/layout-3d.sql?raw'
import fixtureAlignment from '../floors/ground-floor/005_fixture_alignment.sql?raw'
import placements from '../floors/ground-floor/006_placements.sql?raw'
import staff from '../floors/ground-floor/007_staff.sql?raw'
import devices from '../floors/ground-floor/008_devices.sql?raw'
import devicesSeed from '../floors/ground-floor/seed-devices.sql?raw'
import devicesLink from '../floors/ground-floor/008_link.sql?raw'
import replicaLayout from '../floors/ground-floor/009_replica_layout.sql?raw'
import datacentreDressing from '../floors/ground-floor/010_datacentre_dressing.sql?raw'
import commandRing from '../floors/ground-floor/011_command_ring.sql?raw'
import datacentreSeed from '../floors/ground-floor/seed-datacentre.sql?raw'
import replicaRebuild from '../floors/ground-floor/012_replica_rebuild.sql?raw'
import replicaProps from '../floors/ground-floor/replica-props.sql?raw'
import rotation from '../floors/ground-floor/013_rotation.sql?raw'
import shellAlignment from '../floors/ground-floor/014_shell_alignment.sql?raw'
import exitSpawn from '../floors/ground-floor/015_exit_spawn.sql?raw'
import generatorLiftClearance from '../floors/ground-floor/016_generator_lift_clearance.sql?raw'
import operationsSpawnClearance from '../floors/ground-floor/017_operations_spawn_clearance.sql?raw'
import operationsRackAisle from '../floors/ground-floor/018_operations_rack_aisle.sql?raw'
import generatorLiftBay from '../floors/ground-floor/019_generator_lift_bay.sql?raw'
import serverRoom from '../floors/ground-floor/020_server_room.sql?raw'
import singleLiftAndRackAisles from '../floors/ground-floor/021_single_lift_and_rack_aisles.sql?raw'
import idDefaults from '../floors/ground-floor/022_id_defaults.sql?raw'
import shortIds from '../floors/ground-floor/023_short_ids.sql?raw'
import staffAndProps from '../floors/ground-floor/024_staff_and_props.sql?raw'
import facility from '../floors/ground-floor/025_facility.sql?raw'
import facilitySeed from '../floors/ground-floor/seed-facility.sql?raw'
import walkInLift from '../floors/ground-floor/026_walk_in_lift.sql?raw'
import authoredGround from '../floors/ground-floor/authored.sql?raw'

type Floor = (typeof floorCatalog)[keyof typeof floorCatalog]
type Migration = { sql: string; floorSeed?: boolean; upgradeSeed?: string }

const groundUpgrades: Migration[] = [
  { sql: expansion, upgradeSeed: expansionSeed },
  { sql: annex, upgradeSeed: annexSeed },
  { sql: threeDimensions, upgradeSeed: layout3d },
  { sql: fixtureAlignment },
  { sql: placements },
  { sql: staff },
  { sql: `${devices}\n${devicesSeed}\n${devicesLink}` },
  { sql: replicaLayout },
  { sql: datacentreDressing, upgradeSeed: datacentreSeed },
  { sql: commandRing },
  { sql: replicaRebuild, upgradeSeed: replicaProps },
  { sql: rotation },
  { sql: shellAlignment },
  { sql: exitSpawn },
  { sql: generatorLiftClearance },
  { sql: operationsSpawnClearance },
  { sql: operationsRackAisle },
  { sql: generatorLiftBay },
  { sql: serverRoom },
  { sql: singleLiftAndRackAisles },
  { sql: `${objectIds}\n${idDefaults}`, upgradeSeed: shortIds },
  { sql: staffAndProps },
  { sql: facility, upgradeSeed: facilitySeed },
  { sql: walkInLift },
]

const arrivalId =
  "CALL world.rename_id('world.objects', 'id', 'arrival', 'sign1');"
const secondUpgrades: Migration[] = [{ sql: objectIds, upgradeSeed: arrivalId }]

function floorOf(floorId: string): Floor | undefined {
  return Object.hasOwn(floorCatalog, floorId)
    ? floorCatalog[floorId as keyof typeof floorCatalog]
    : undefined
}

function migrationsFor(floorId: string, floor: Floor | undefined) {
  const steps: Migration[] = [
    { sql: worldMigration },
    { sql: kindsMigration },
    ...(floor ? [{ sql: floor.migration, floorSeed: true }] : []),
    ...(floorId === groundFloor ? groundUpgrades : []),
    ...(floorId === secondFloor ? secondUpgrades : []),
  ]
  return steps.map((step, index) => ({ ...step, version: index + 1 }))
}

async function seedLegacyGroundDesks(tx: Transaction) {
  await tx.query(
    `INSERT INTO ground_floor.desktops
    (desktop_id, label, x, y, width, height, layer, solid, cta_key, operator_name)
    VALUES ('desk-01', 'Intake Desk', 459, 189, 104, 83, 10, true, 'desktop-contact', $1),
           ('desk-02', 'Dispatch Desk', 611, 189, 104, 83, 10, true, NULL, 'Nora'),
           ('desk-03', 'Operations Desk', 763, 189, 104, 83, 10, true, NULL, 'Mina'),
           ('desk-04', 'Service Desk', 459, 431, 104, 83, 10, true, NULL, 'Jules'),
           ('desk-05', 'Records Desk', 611, 431, 104, 83, 10, true, NULL, 'Rowan'),
           ('desk-06', 'Facilities Desk', 763, 431, 104, 83, 10, true, NULL, 'Ivo')`,
    [playerName],
  )
}

async function seedAuthoredGround(tx: Transaction) {
  await tx.exec(`${authoredGround}\n${facilitySeed}`)
  await tx.query(
    `INSERT INTO ground_floor.desktops
    (desktop_id, label, solid, cta_key, operator_name, mission_id)
    VALUES ('desk1', 'Intake Desk', true, 'desktop-contact', $1, 'intake-queue'),
           ('desk2', 'Dispatch Desk', true, NULL, 'Nora', 'dispatch-routes'),
           ('desk3', 'Operations Desk', true, NULL, 'Mina', 'uptime-report'),
           ('desk4', 'Service Desk', true, NULL, 'Jules', 'service-tickets'),
           ('desk5', 'Records Desk', true, NULL, 'Rowan', 'records-audit'),
           ('desk6', 'Facilities Desk', true, NULL, 'Ivo', 'facility-checks')`,
    [playerName],
  )
  await tx.exec(
    `INSERT INTO ground_floor.desktop_placements (desktop_id, x, y, width, height, layer) VALUES
    ('desk1', 190, 440, 104, 83, 10),
    ('desk2', 280, 660, 104, 83, 10),
    ('desk3', 296, 600, 80, 56, 10),
    ('desk4', 150, 150, 104, 83, 10),
    ('desk5', 560, 150, 104, 83, 10),
    ('desk6', 900, 320, 104, 83, 10)`,
  )
}

async function seedNewFloor(tx: Transaction, floorId: string) {
  if (floorId === groundFloor) return seedAuthoredGround(tx)
  const floor = floorOf(floorId)
  if (floor) await tx.exec(floor.seed)
}

export async function resetFloor(tx: Transaction, floorId: string) {
  const tables =
    floorId === groundFloor
      ? 'ground_floor.desktops, ground_floor.elevators, ground_floor.staff, ground_floor.props, ground_floor.servers, ground_floor.devices, ground_floor.sectors, ground_floor.pdus, ground_floor.mains, ground_floor.missions'
      : 'world.objects'
  await tx.exec(`TRUNCATE ${tables}, abaddon_internal.departure CASCADE`)
  await seedNewFloor(tx, floorId)
}

export async function openFloorStore(
  saveId: string,
  floorId: string,
): Promise<PGlite> {
  const validId = /^[a-z0-9][a-z0-9-]{0,63}$/
  if (
    ![saveId, floorId].every((id) => typeof id === 'string' && validId.test(id))
  )
    throw new Error('Invalid save or floor ID')
  const db = await PGlite.create(`idb://abaddon/${saveId}/${floorId}`)
  try {
    await db.transaction(async (tx) => {
      await tx.exec(`CREATE SCHEMA IF NOT EXISTS abaddon_internal;
        CREATE TABLE IF NOT EXISTS abaddon_internal.schema_migrations (version integer PRIMARY KEY);`)
      const { rows } = await tx.query<{ version: number }>(
        'SELECT version FROM abaddon_internal.schema_migrations',
      )
      const applied = new Set(rows.map((row) => row.version))
      const fresh = applied.size === 0
      const floor = floorOf(floorId)
      for (const step of migrationsFor(floorId, floor)) {
        if (applied.has(step.version)) continue
        if (step.sql) await tx.exec(step.sql)
        if (!fresh && step.floorSeed && floor) {
          await tx.exec(floor.seed)
          if (floorId === groundFloor) await seedLegacyGroundDesks(tx)
        }
        if (!fresh && step.upgradeSeed) await tx.exec(step.upgradeSeed)
        await tx.query(
          'INSERT INTO abaddon_internal.schema_migrations VALUES ($1)',
          [step.version],
        )
      }
      if (fresh) await resetFloor(tx, floorId)
    })
    return db
  } catch (error) {
    await db.close()
    throw error
  }
}
