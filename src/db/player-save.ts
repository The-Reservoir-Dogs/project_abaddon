import { PGlite } from '@electric-sql/pglite'
import saveMigration from './migrations/player/001_save.sql?raw'
import tutorialMigration from './migrations/player/002_tutorials.sql?raw'

export type PlayerSave = {
  version: 1
  currentFloor: string
  completed: string[]
  resetPending: boolean
  tutorials: string[]
}

type LegacyProgress = Pick<PlayerSave, 'completed' | 'resetPending'>

const migrations = [saveMigration, tutorialMigration]
const legacyDatabase = 'abaddon-progress'
const legacyStore = 'floors'
const validId = /^[a-z0-9][a-z0-9-]{0,63}$/

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function parseLegacy(value: unknown): LegacyProgress {
  if (
    typeof value === 'object' &&
    value !== null &&
    'version' in value &&
    value.version === 1 &&
    'completed' in value &&
    isStringList(value.completed) &&
    'resetPending' in value &&
    typeof value.resetPending === 'boolean'
  )
    return { completed: value.completed, resetPending: value.resetPending }
  throw new Error('Unsupported legacy progress save.')
}

export function parsePlayerSave(value: unknown): PlayerSave {
  if (
    typeof value === 'object' &&
    value !== null &&
    'version' in value &&
    value.version === 1 &&
    'currentFloor' in value &&
    typeof value.currentFloor === 'string' &&
    validId.test(value.currentFloor) &&
    'completed' in value &&
    isStringList(value.completed) &&
    'resetPending' in value &&
    typeof value.resetPending === 'boolean' &&
    (!('tutorials' in value) || isStringList(value.tutorials))
  )
    return {
      version: 1,
      currentFloor: value.currentFloor,
      completed: value.completed,
      resetPending: value.resetPending,
      tutorials: 'tutorials' in value ? (value.tutorials as string[]) : [],
    }
  throw new Error('Unsupported progress save.')
}

function request<T>(action: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    action.onsuccess = () => resolve(action.result)
    action.onerror = () => reject(action.error)
  })
}

async function openLegacy() {
  const open = indexedDB.open(legacyDatabase, 1)
  open.onupgradeneeded = () => open.result.createObjectStore(legacyStore)
  return request(open)
}

async function readLegacy(key: string) {
  const db = await openLegacy()
  try {
    const value: unknown = await request(
      db.transaction(legacyStore).objectStore(legacyStore).get(key),
    )
    return value === undefined ? undefined : parseLegacy(value)
  } finally {
    db.close()
  }
}

async function deleteLegacy(key: string) {
  const db = await openLegacy()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(legacyStore, 'readwrite')
      tx.oncomplete = () => resolve()
      tx.onabort = () =>
        reject(tx.error ?? new Error('Legacy progress could not be removed.'))
      tx.objectStore(legacyStore).delete(key)
    })
  } finally {
    db.close()
  }
}

async function migrate(db: PGlite, initial: PlayerSave) {
  await db.transaction(async (tx) => {
    const { rows } = await tx.query<{ exists: boolean }>(
      "SELECT to_regclass('public.save_meta') IS NOT NULL AS exists",
    )
    const applied = rows[0]?.exists
      ? (await tx.query<{ version: number }>('SELECT version FROM save_meta'))
          .rows
      : []
    for (const [index, sql] of migrations.entries()) {
      const version = index + 1
      if (applied.some((row) => row.version === version)) continue
      await tx.exec(sql)
      await tx.query('INSERT INTO save_meta (version) VALUES ($1)', [version])
    }
    await tx.query(
      'INSERT INTO progress (current_floor, completed) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [initial.currentFloor, initial.completed],
    )
    await tx.query(
      'INSERT INTO resume (reset_pending) VALUES ($1) ON CONFLICT DO NOTHING',
      [initial.resetPending],
    )
  })
  await db.syncToFs()
}

async function read(db: PGlite) {
  const { rows } = await db.query<{
    current_floor: unknown
    completed: unknown
    reset_pending: unknown
    tutorials: unknown
  }>(
    'SELECT current_floor, completed, reset_pending, tutorials FROM progress CROSS JOIN resume',
  )
  const row = rows[0]
  if (!row || rows.length !== 1) throw new Error('Unsupported progress save.')
  return parsePlayerSave({
    version: 1,
    currentFloor: row.current_floor,
    completed: row.completed,
    resetPending: row.reset_pending,
    tutorials: row.tutorials,
  })
}

async function write(db: PGlite, value: PlayerSave) {
  const save = parsePlayerSave(value)
  await db.transaction(async (tx) => {
    await tx.query(
      'UPDATE progress SET current_floor = $1, completed = $2, tutorials = $3',
      [save.currentFloor, save.completed, save.tutorials],
    )
    await tx.query('UPDATE resume SET reset_pending = $1', [save.resetPending])
  })
  await db.syncToFs()
}

export async function openPlayerSave(saveId: string, initial: PlayerSave) {
  if (typeof saveId !== 'string' || !validId.test(saveId))
    throw new Error('Invalid save ID')
  const legacyKey = `${saveId}/ground-floor`
  const legacy = await readLegacy(legacyKey)
  const db = await PGlite.create(`idb://abaddon/${saveId}/player`)
  try {
    await migrate(db, legacy ? { ...initial, ...legacy } : initial)
    if (legacy) {
      const saved = await read(db)
      if (
        saved.resetPending !== legacy.resetPending ||
        saved.completed.join('\n') !== legacy.completed.join('\n')
      )
        throw new Error('Legacy progress migration could not be verified.')
      await deleteLegacy(legacyKey)
    }
  } catch (error) {
    await db.close()
    throw error
  }
  let pending: Promise<unknown> = Promise.resolve()
  const track = <T>(task: Promise<T>) => {
    pending = pending.then(
      () => task,
      () => task,
    )
    return task
  }
  return {
    read: () => read(db),
    save: (value: PlayerSave) => track(write(db, value)),
    flush: async () => {
      await pending.catch(() => undefined)
      await db.syncToFs()
    },
    close: async () => {
      await pending.catch(() => undefined)
      await db.close()
    },
  }
}
