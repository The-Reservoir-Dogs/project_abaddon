import { PGlite } from '@electric-sql/pglite'
import migration from '../../src/db/migrations/001_world.sql?raw'

export async function seedLegacyFloor() {
  const db = await PGlite.create('idb://abaddon/legacy/fixture')
  try {
    await db.exec(migration)
    await db.exec(`CREATE SCHEMA abaddon_internal;
      CREATE TABLE abaddon_internal.schema_migrations (version integer PRIMARY KEY);
      INSERT INTO abaddon_internal.schema_migrations VALUES (1);
      INSERT INTO world.objects (id, x, y, width, height, asset_key, cta_key)
      VALUES ('legacy', 12, 34, 24, 16, 'custom-art', 'custom-action');`)
  } finally {
    await db.close()
  }
}
