import type { PGlite, Transaction } from '@electric-sql/pglite'
import { floorCatalog } from '../floors/catalog.ts'
import { parsePlayerSave, type PlayerSave } from './player-save.ts'

export const saveFormat = 'abaddon-save'
export const saveFormatVersion = 1

export type FloorState = {
  floorId: string
  schemaVersion: number
  departed: boolean
  tables: Record<string, Record<string, unknown>[]>
}

export type SaveFile = {
  format: typeof saveFormat
  version: typeof saveFormatVersion
  exportedAt: string
  progress: PlayerSave
  floors: FloorState[]
}

const tag = '$abaddon_save$'
const identifier = /^[a-z_][a-z0-9_]{0,62}$/
const tableName = /^[a-z_][a-z0-9_]{0,62}\.[a-z_][a-z0-9_]{0,62}$/
const maxBytes = 8_000_000

function corrupt(): never {
  throw new Error('This save file is damaged or not a Project Abaddon save.')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseFloor(value: unknown): FloorState {
  if (!isRecord(value)) corrupt()
  const { floorId, schemaVersion, departed, tables } = value
  if (
    typeof floorId !== 'string' ||
    !Object.hasOwn(floorCatalog, floorId) ||
    typeof schemaVersion !== 'number' ||
    !Number.isInteger(schemaVersion) ||
    schemaVersion < 1 ||
    typeof departed !== 'boolean' ||
    !isRecord(tables)
  )
    corrupt()
  const parsed: FloorState['tables'] = {}
  for (const [name, rows] of Object.entries(tables)) {
    if (!tableName.test(name) || !Array.isArray(rows) || !rows.every(isRecord))
      corrupt()
    parsed[name] = rows
  }
  return { floorId, schemaVersion, departed, tables: parsed }
}

export function parseSaveFile(value: unknown): SaveFile {
  if (!isRecord(value)) corrupt()
  const { format, version, exportedAt, progress, floors } = value
  if (format !== saveFormat) corrupt()
  if (version !== saveFormatVersion)
    throw new Error('This save file was made by an unsupported game version.')
  if (typeof exportedAt !== 'string' || !Array.isArray(floors)) corrupt()
  let player: PlayerSave
  try {
    player = parsePlayerSave(progress)
  } catch {
    corrupt()
  }
  const parsed = floors.map(parseFloor)
  const ids = parsed.map((floor) => floor.floorId)
  if (
    new Set(ids).size !== ids.length ||
    !Object.keys(floorCatalog).every((id) => ids.includes(id))
  )
    corrupt()
  return {
    format: saveFormat,
    version: saveFormatVersion,
    exportedAt,
    progress: player,
    floors: parsed,
  }
}

export function encodeSaveFile(save: SaveFile) {
  const body = JSON.stringify(parseSaveFile(save)).replaceAll('$', '\\u0024')
  return [
    '-- Project Abaddon save file',
    `-- format: ${saveFormat} ${saveFormatVersion}`,
    `-- exported: ${save.exportedAt}`,
    `SELECT ${tag}${body}${tag}::jsonb AS abaddon_save;`,
    '',
  ].join('\n')
}

export function decodeSaveFile(text: string): SaveFile {
  if (typeof text !== 'string' || text.length > maxBytes) corrupt()
  const header = /^-- format: abaddon-save (\d+)$/m.exec(text)
  if (!header) corrupt()
  if (Number(header[1]) !== saveFormatVersion)
    throw new Error('This save file was made by an unsupported game version.')
  const start = text.indexOf(tag)
  const end = text.lastIndexOf(tag)
  if (start < 0 || end <= start) corrupt()
  let value: unknown
  try {
    value = JSON.parse(text.slice(start + tag.length, end))
  } catch {
    corrupt()
  }
  return parseSaveFile(value)
}

type Queryable = Pick<Transaction, 'query'>

async function floorTables(db: Queryable) {
  const { rows } = await db.query<{ schema: string; name: string }>(
    `SELECT table_schema AS schema, table_name AS name FROM information_schema.tables
     WHERE table_type = 'BASE TABLE'
       AND table_schema NOT IN ('pg_catalog', 'information_schema', 'abaddon_internal')
       AND table_schema NOT LIKE 'pg\\_%'
     ORDER BY 1, 2`,
  )
  return rows.map(({ schema, name }) => {
    if (!identifier.test(schema) || !identifier.test(name))
      throw new Error('Unexpected floor table name')
    return `${schema}.${name}`
  })
}

const quoted = (name: string) =>
  name
    .split('.')
    .map((part) => `"${part}"`)
    .join('.')

async function schemaVersion(db: Queryable) {
  const { rows } = await db.query<{ version: number | null }>(
    'SELECT max(version) AS version FROM abaddon_internal.schema_migrations',
  )
  return rows[0]?.version ?? 0
}

export async function dumpFloor(
  db: PGlite,
  floorId: string,
): Promise<FloorState> {
  return db.transaction(async (tx) => {
    await tx.exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY')
    const tables: FloorState['tables'] = {}
    for (const name of await floorTables(tx)) {
      const { rows } = await tx.query<{ rows: Record<string, unknown>[] }>(
        `SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) AS rows FROM ${quoted(name)} AS t`,
      )
      tables[name] = rows[0]?.rows ?? []
    }
    const departure = await tx.query(
      'SELECT singleton FROM abaddon_internal.departure',
    )
    return {
      floorId,
      schemaVersion: await schemaVersion(tx),
      departed: departure.rows.length > 0,
      tables,
    }
  })
}

export async function restoreFloor(db: PGlite, state: FloorState) {
  const floor = parseFloor(state)
  await db.transaction(async (tx) => {
    if ((await schemaVersion(tx)) !== floor.schemaVersion)
      throw new Error('This save file needs a different floor version.')
    const tables = await floorTables(tx)
    const given = Object.keys(floor.tables).sort()
    if (given.join('\n') !== [...tables].sort().join('\n')) corrupt()
    await tx.exec(
      `TRUNCATE ${[...tables.map(quoted), 'abaddon_internal.departure'].join(', ')} CASCADE`,
    )
    for (const name of tables)
      await tx.exec(`ALTER TABLE ${quoted(name)} DISABLE TRIGGER USER`)
    let pending = tables.filter((name) => floor.tables[name]?.length)
    while (pending.length) {
      const failed: string[] = []
      for (const name of pending) {
        await tx.exec('SAVEPOINT restore_table')
        try {
          await tx.query(
            `INSERT INTO ${quoted(name)} SELECT * FROM jsonb_populate_recordset(NULL::${quoted(name)}, $1::jsonb)`,
            [JSON.stringify(floor.tables[name])],
          )
          await tx.exec('RELEASE SAVEPOINT restore_table')
        } catch {
          await tx.exec('ROLLBACK TO SAVEPOINT restore_table')
          failed.push(name)
        }
      }
      if (failed.length === pending.length) corrupt()
      pending = failed
    }
    for (const name of tables)
      await tx.exec(`ALTER TABLE ${quoted(name)} ENABLE TRIGGER USER`)
    for (const name of tables) {
      const { rows } = await tx.query<{ count: number }>(
        `SELECT count(*)::int AS count FROM ${quoted(name)}`,
      )
      if (rows[0]?.count !== (floor.tables[name]?.length ?? 0)) corrupt()
    }
    if (floor.departed)
      await tx.exec('INSERT INTO abaddon_internal.departure DEFAULT VALUES')
  })
}
