import { PGlite, type Transaction } from '@electric-sql/pglite'
import { floorCatalog, groundFloor, playerName } from '../floors/catalog.ts'
import worldMigration from './migrations/001_world.sql?raw'
import kindsMigration from './migrations/002_kinds.sql?raw'
import expansion from '../floors/ground-floor/002_expansion.sql?raw'
import expansionSeed from '../floors/ground-floor/seed-expansion.sql?raw'
import annex from '../floors/ground-floor/003_annex.sql?raw'
import annexSeed from '../floors/ground-floor/seed-annex.sql?raw'
import threeDimensions from '../floors/ground-floor/004_three_dimensions.sql?raw'
import layout3d from '../floors/ground-floor/layout-3d.sql?raw'
import fixtureAlignment from '../floors/ground-floor/005_fixture_alignment.sql?raw'

async function seed(tx: Transaction, floorId: string) {
  if (!Object.hasOwn(floorCatalog, floorId)) return
  await tx.exec(floorCatalog[floorId as keyof typeof floorCatalog].seed)
  if (floorId === groundFloor) {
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
}

export async function resetFloor(tx: Transaction, floorId: string) {
  await tx.exec('TRUNCATE world.objects, abaddon_internal.departure')
  if (floorId === groundFloor)
    await tx.exec(
      'TRUNCATE ground_floor.desktops, ground_floor.elevators, world.npcs',
    )
  await seed(tx, floorId)
  if (floorId === groundFloor)
    await tx.exec(expansionSeed + annexSeed + layout3d + fixtureAlignment)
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
      const floor = Object.hasOwn(floorCatalog, floorId)
        ? floorCatalog[floorId as keyof typeof floorCatalog]
        : undefined
      for (const [index, sql] of [
        worldMigration,
        kindsMigration,
        floor?.migration,
        ...(floorId === groundFloor
          ? [expansion, annex, threeDimensions, fixtureAlignment]
          : []),
      ].entries()) {
        const version = index + 1
        if (
          rows.some((row) => row.version === version) ||
          (version === 3 && !floor)
        )
          continue
        if (sql) await tx.exec(sql)
        if (version === 3) await seed(tx, floorId)
        if (version === 4) await tx.exec(expansionSeed)
        if (version === 5) await tx.exec(annexSeed)
        if (version === 6) await tx.exec(layout3d)
        await tx.query(
          'INSERT INTO abaddon_internal.schema_migrations VALUES ($1)',
          [version],
        )
      }
    })
    return db
  } catch (error) {
    await db.close()
    throw error
  }
}
