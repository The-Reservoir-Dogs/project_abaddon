import type { PGlite } from '@electric-sql/pglite'
import shortIds from '../../src/floors/ground-floor/023_short_ids.sql?raw'

export async function restoreOldIds(db: PGlite) {
  await db.exec(shortIds.replace(/'([^']+)', '([^']+)'\);/g, "'$2', '$1');"))
}
