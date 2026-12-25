import { isSceneObject } from '../engine/world.ts'
import type { RunnerReply, RunnerRequest } from './protocol.ts'

function isReply(
  data: unknown,
): data is Extract<RunnerReply, { type: 'result' }> {
  if (!data || typeof data !== 'object') return false
  const { type, objects, departed, query, matched, refreshFailed } =
    data as Record<string, unknown>
  return (
    type === 'result' &&
    typeof departed === 'boolean' &&
    (objects === undefined ||
      (Array.isArray(objects) && objects.every(isSceneObject))) &&
    (matched === undefined || typeof matched === 'boolean') &&
    (refreshFailed === undefined || typeof refreshFailed === 'boolean') &&
    (query === undefined || validQuery(query))
  )
}

function validQuery(query: unknown) {
  if (!query || typeof query !== 'object') return false
  const { columns, rows, affectedRows } = query as Record<string, unknown>
  return (
    Array.isArray(columns) &&
    columns.every((value) => typeof value === 'string') &&
    Array.isArray(rows) &&
    rows.every((row) => Array.isArray(row) && row.length === columns.length) &&
    (affectedRows === undefined || typeof affectedRows === 'number')
  )
}

export class FloorDisconnectedError extends Error {
  constructor() {
    super('Floor worker disconnected. Reload the floor before retrying.')
  }
}

export async function requestFloor(request: RunnerRequest) {
  const worker = new Worker(new URL('./sql.worker.ts', import.meta.url), {
    type: 'module',
  })
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await new Promise<Extract<RunnerReply, { type: 'result' }>>(
      (resolve, reject) => {
        const disconnected = () => reject(new FloorDisconnectedError())
        timer = setTimeout(disconnected, 20_000)
        worker.onerror = disconnected
        worker.onmessageerror = disconnected
        worker.onmessage = ({ data }: MessageEvent<RunnerReply>) => {
          if (data?.type === 'error' && typeof data.message === 'string')
            reject(new Error(data.message))
          else if (isReply(data)) resolve(data)
          else disconnected()
        }
        worker.postMessage(request)
      },
    )
  } finally {
    clearTimeout(timer)
    worker.terminate()
  }
}

export async function loadFloorSnapshot(saveId: string, floorId: string) {
  const { objects } = await requestFloor({ type: 'snapshot', saveId, floorId })
  if (!objects) throw new Error('Missing floor snapshot')
  return objects
}
