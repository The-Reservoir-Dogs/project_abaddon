// Adapted from sql_engine's PGlite worker. Player SQL always runs with the restricted role.
import type { Transaction } from '@electric-sql/pglite'
import { loadModule } from 'libpg-query'
import parserWasm from '../../node_modules/libpg-query/wasm/libpg-query.wasm?url'
import { isSceneObject } from '../engine/world.ts'
import { floorCatalog, playerName } from '../floors/catalog.ts'
import { liftDeparted, matchesResult } from './expectations.ts'
import { loadCriterion, loadGuidance } from './gameplay.ts'
import { openFloorStore, resetFloor } from './floor-store.ts'
import type { QueryResult, RunnerReply, RunnerRequest } from './protocol.ts'
import { playerStatement } from './sql-policy.ts'
import { dumpFloor, restoreFloor } from './save-file.ts'

const worker = self as DedicatedWorkerGlobalScope

async function exportFloors(saveId: string) {
  const floors = []
  for (const floorId of Object.keys(floorCatalog)) {
    const db = await openFloorStore(saveId, floorId)
    try {
      floors.push(await dumpFloor(db, floorId))
    } finally {
      await db.close()
    }
  }
  return floors
}

async function importFloors(
  saveId: string,
  floors: Extract<RunnerRequest, { type: 'import' }>['floors'],
) {
  if (!Array.isArray(floors)) throw new Error('Invalid save import')
  for (const floor of floors) {
    const db = await openFloorStore(saveId, floor.floorId)
    try {
      await restoreFloor(db, floor)
      await db.syncToFs()
    } finally {
      await db.close()
    }
  }
}

async function snapshot(tx: Transaction) {
  const { rows } = await tx.query(
    'SELECT * FROM world.scene_objects ORDER BY layer, source, id LIMIT 1001',
  )
  if (rows.length > 1000)
    throw new Error('Floor exceeds the scene object limit')
  if (!rows.every(isSceneObject))
    throw new Error('Invalid scene object in floor database')
  return rows
}

async function query(
  tx: Transaction,
  sql: string,
  params: string[],
): Promise<QueryResult> {
  const { rows, fields, affectedRows } = await tx.query(sql, params, {
    rowMode: 'array',
  })
  return {
    columns: fields.map((field) => field.name),
    rows: rows as unknown[][],
    affectedRows,
  }
}

const liftRows = 'SELECT * FROM ground_floor.elevators ORDER BY elevator_id'

const boundRead = (sql: string) =>
  `SELECT * FROM (\n${sql}\n) AS floor_result LIMIT 201`

worker.onmessage = async ({ data }: MessageEvent<RunnerRequest>) => {
  try {
    if (
      !data ||
      !['guidance', 'snapshot', 'reset', 'run', 'export', 'import'].includes(
        data.type,
      )
    )
      throw new Error('Invalid floor request')
    if (data.type === 'export') {
      worker.postMessage({
        type: 'export',
        floors: await exportFloors(data.saveId),
      } satisfies RunnerReply)
      return
    }
    if (data.type === 'import') {
      await importFloors(data.saveId, data.floors)
      worker.postMessage({ type: 'imported' } satisfies RunnerReply)
      return
    }
    if (data.type === 'guidance') {
      worker.postMessage({
        type: 'guidance',
        guidance: await loadGuidance(data.floorId),
      } satisfies RunnerReply)
      return
    }
    if (data.type === 'run') {
      const response = await fetch(parserWasm)
      if (!response.ok) throw new Error('SQL parser could not load')
      await loadModule({ wasm: await response.arrayBuffer() })
    }
    const statement =
      data.type === 'run' ? await playerStatement(data.sql) : undefined
    const criterion =
      data.type === 'run' && data.checkpoint
        ? await loadCriterion(data.floorId, data.checkpoint)
        : undefined
    const db = await openFloorStore(data.saveId, data.floorId)
    let reply: RunnerReply
    try {
      reply = await db.transaction(async (tx) => {
        if (data.type === 'reset') await resetFloor(tx, data.floorId)
        const receipt = await tx.query(
          'SELECT singleton FROM abaddon_internal.departure',
        )
        let departed = receipt.rows.length > 0
        if (!statement || data.type !== 'run')
          return { type: 'result', objects: await snapshot(tx), departed }

        const departing =
          !departed &&
          statement.write &&
          criterion?.kind === 'state' &&
          criterion.liftRange &&
          data.nearLift === true
        const before = departing
          ? (await tx.query<Record<string, unknown>>(liftRows)).rows
          : []
        await tx.exec(
          "SET LOCAL statement_timeout = '2s'; SET LOCAL search_path = pg_catalog; SET LOCAL ROLE abaddon_player",
        )
        const params =
          criterion?.playerParameter && statement.playerParameter
            ? [playerName]
            : []
        const result = await query(
          tx,
          statement.write ? statement.text : boundRead(statement.text),
          params,
        )
        if (result.rows.length > 200 || JSON.stringify(result).length > 100_000)
          throw new Error('Result too large. Select fewer rows or columns.')
        let matched = false
        if (!statement.write && criterion?.expected) {
          const expected = await query(
            tx,
            boundRead(criterion.expected),
            criterion.playerParameter ? [playerName] : [],
          )
          matched = matchesResult(result, expected)
          if (matched && criterion.precondition)
            matched =
              (await query(tx, criterion.precondition, [])).rows.length > 0
        }
        await tx.exec('RESET ROLE')
        if (!statement.write)
          return { type: 'result', query: result, matched, departed }
        await snapshot(tx)
        if (
          departing &&
          liftDeparted(
            before,
            (await tx.query<Record<string, unknown>>(liftRows)).rows,
          )
        ) {
          await tx.exec('INSERT INTO abaddon_internal.departure DEFAULT VALUES')
          departed = true
        }
        return { type: 'result', query: result, departed }
      })
      if (statement?.write && reply.type === 'result') {
        try {
          reply.objects = await db.transaction(snapshot)
        } catch {
          reply.refreshFailed = true
        }
      }
    } finally {
      await db.close()
    }
    worker.postMessage(reply)
  } catch (error) {
    worker.postMessage({
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    } satisfies RunnerReply)
  }
}
