// Adapted from sql_engine's PGlite worker. Player SQL always runs with the restricted role.
import type { Transaction } from '@electric-sql/pglite'
import { loadModule } from 'libpg-query'
import parserWasm from '../../node_modules/libpg-query/wasm/libpg-query.wasm?url'
import { isSceneObject } from '../engine/world.ts'
import { groundFloor, playerName } from '../floors/catalog.ts'
import { checkpoints, liftRows } from '../floors/ground-floor/checkpoints.ts'
import { liftDeparted, matchesResult } from './expectations.ts'
import { openFloorStore, resetFloor } from './floor-store.ts'
import type { QueryResult, RunnerReply, RunnerRequest } from './protocol.ts'
import { playerStatement } from './sql-policy.ts'

const worker = self as DedicatedWorkerGlobalScope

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

const boundRead = (sql: string) =>
  `SELECT * FROM (\n${sql}\n) AS floor_result LIMIT 201`

worker.onmessage = async ({ data }: MessageEvent<RunnerRequest>) => {
  try {
    if (!data || !['snapshot', 'reset', 'run'].includes(data.type))
      throw new Error('Invalid floor request')
    if (data.type === 'run') {
      const response = await fetch(parserWasm)
      if (!response.ok) throw new Error('SQL parser could not load')
      await loadModule({ wasm: await response.arrayBuffer() })
    }
    const statement =
      data.type === 'run' ? await playerStatement(data.sql) : undefined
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

        const beat =
          data.floorId === groundFloor
            ? checkpoints.find((beat) => beat.id === data.checkpoint)
            : undefined
        const departing =
          !departed &&
          statement.write &&
          data.nearLift === true &&
          beat?.id === 'operate-lift'
        const before = departing
          ? (await tx.query<Record<string, unknown>>(liftRows)).rows
          : []
        await tx.exec(
          "SET LOCAL statement_timeout = '2s'; SET LOCAL search_path = pg_catalog; SET LOCAL ROLE abaddon_player",
        )
        const params =
          beat?.id === 'find-own-desktop' && statement.playerParameter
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
        if (!statement.write && beat?.expectation) {
          const expected = await query(
            tx,
            boundRead(beat.expectation),
            beat.id === 'find-own-desktop' ? [playerName] : [],
          )
          matched = matchesResult(result, expected)
          if (beat.id === 'inspect-elevators') {
            matched &&=
              expected.rows.some(
                (row) => row[0] === 'lift-01' && row[3] === 0,
              ) &&
              expected.rows.some((row) => row[0] === 'lift-02' && row[3] === 3)
          }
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
