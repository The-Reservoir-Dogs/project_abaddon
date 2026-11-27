// Adapted from sql_engine's PGlite worker. Only trusted operations are wired here.
import { openFloorStore } from './floor-store.ts'
import type { RunnerReply, SnapshotRequest } from './protocol.ts'
import { isSceneObject } from '../engine/world.ts'

const worker = self as DedicatedWorkerGlobalScope

function send(reply: RunnerReply) {
  worker.postMessage(reply)
}

worker.onmessage = async ({ data }: MessageEvent<SnapshotRequest>) => {
  try {
    if (data?.type !== 'snapshot') throw new Error('Unsupported worker request')
    const db = await openFloorStore(data.saveId, data.floorId)
    const { rows } = await db
      .query('SELECT * FROM world.scene_objects ORDER BY layer, source, id LIMIT 1001')
      .finally(() => db.close())
    if (rows.length > 1000) throw new Error('Floor exceeds the scene object limit')
    if (!rows.every(isSceneObject)) throw new Error('Invalid scene object in floor database')
    send({ type: 'result', objects: rows })
  } catch (error) {
    send({ type: 'error', message: error instanceof Error ? error.message : String(error) })
  }
}
