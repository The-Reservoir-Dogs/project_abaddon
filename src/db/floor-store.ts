import { PGlite } from '@electric-sql/pglite'
import worldMigration from './migrations/001_world.sql?raw'

export async function openFloorStore(saveId: string, floorId: string): Promise<PGlite> {
  const validId = /^[a-z0-9][a-z0-9-]{0,63}$/
  if (![saveId, floorId].every(id => typeof id === 'string' && validId.test(id))) {
    throw new Error('Invalid save or floor ID')
  }

  const db = await PGlite.create(`idb://abaddon/${saveId}/${floorId}`)
  try {
    await db.transaction(async tx => {
      await tx.exec(`
        CREATE SCHEMA IF NOT EXISTS abaddon_internal;
        CREATE TABLE IF NOT EXISTS abaddon_internal.schema_migrations (version integer PRIMARY KEY);
      `)
      const { rows } = await tx.query('SELECT version FROM abaddon_internal.schema_migrations WHERE version = 1')
      if (rows.length === 0) {
        await tx.exec(worldMigration)
        await tx.query('INSERT INTO abaddon_internal.schema_migrations VALUES (1)')
      }
    })
    return db
  } catch (error) {
    await db.close()
    throw error
  }
}
