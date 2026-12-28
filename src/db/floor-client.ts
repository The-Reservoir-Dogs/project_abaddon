import { isSceneObject } from '../engine/world.ts'
import type { Criterion, Guidance } from './gameplay.ts'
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

function isGuidance(value: unknown): value is Guidance {
  if (!value || typeof value !== 'object') return false
  const {
    id,
    mission,
    title,
    speaker,
    text,
    anchor,
    action,
    sql,
    playerParameter,
    liftRange,
  } = value as Record<string, unknown>
  const target = anchor as Record<string, unknown> | null
  return (
    typeof id === 'string' &&
    typeof mission === 'string' &&
    typeof title === 'string' &&
    (speaker === 'Anonymous' || speaker === 'Zolom') &&
    Array.isArray(text) &&
    text.every((line) => typeof line === 'string') &&
    !!target &&
    typeof target.source === 'string' &&
    typeof target.id === 'string' &&
    (action === undefined || typeof action === 'string') &&
    (sql === undefined || typeof sql === 'string') &&
    typeof playerParameter === 'boolean' &&
    typeof liftRange === 'boolean'
  )
}

function isCriterion(value: unknown): value is Criterion {
  if (!value || typeof value !== 'object') return false
  const { id, kind, expected, precondition, playerParameter, liftRange } =
    value as Record<string, unknown>
  return (
    typeof id === 'string' &&
    (kind === 'action' || kind === 'result' || kind === 'state') &&
    (expected === undefined || typeof expected === 'string') &&
    (precondition === undefined || typeof precondition === 'string') &&
    typeof playerParameter === 'boolean' &&
    typeof liftRange === 'boolean'
  )
}

export class FloorDisconnectedError extends Error {
  constructor() {
    super('Floor worker disconnected. Reload the floor before retrying.')
  }
}

async function talk(
  request: RunnerRequest,
  accept: (data: unknown) => boolean,
) {
  const worker = new Worker(new URL('./sql.worker.ts', import.meta.url), {
    type: 'module',
  })
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await new Promise<unknown>((resolve, reject) => {
      const disconnected = () => reject(new FloorDisconnectedError())
      timer = setTimeout(disconnected, 20_000)
      worker.onerror = disconnected
      worker.onmessageerror = disconnected
      worker.onmessage = ({ data }: MessageEvent<RunnerReply>) => {
        if (data?.type === 'error' && typeof data.message === 'string')
          reject(new Error(data.message))
        else if (accept(data)) resolve(data)
        else disconnected()
      }
      worker.postMessage(request)
    })
  } finally {
    clearTimeout(timer)
    worker.terminate()
  }
}

type Gameplay = Extract<RunnerReply, { type: 'guidance' }>
const gameplay = new Map<string, Promise<Gameplay>>()

function loadGameplay(floorId: string) {
  const cached = gameplay.get(floorId)
  if (cached) return cached
  const loading = talk({ type: 'guidance', floorId }, (data) => {
    const { type, guidance, criteria } = (data ?? {}) as Record<string, unknown>
    return (
      type === 'guidance' &&
      Array.isArray(guidance) &&
      guidance.every(isGuidance) &&
      Array.isArray(criteria) &&
      criteria.every(isCriterion)
    )
  }) as Promise<Gameplay>
  gameplay.set(floorId, loading)
  loading.catch(() => gameplay.delete(floorId))
  return loading
}

type RunRequest = Extract<RunnerRequest, { type: 'run' }>
export type FloorCall =
  | Extract<RunnerRequest, { type: 'snapshot' | 'reset' }>
  | (Omit<RunRequest, 'criterion'> & { checkpoint: string })

async function runnerRequest(call: FloorCall): Promise<RunnerRequest> {
  if (call.type !== 'run') return call
  const { checkpoint, ...run } = call
  if (!checkpoint) return run
  const { criteria } = await loadGameplay(run.floorId)
  return { ...run, criterion: criteria.find(({ id }) => id === checkpoint) }
}

export async function requestFloor(call: FloorCall) {
  return (await talk(await runnerRequest(call), isReply)) as Extract<
    RunnerReply,
    { type: 'result' }
  >
}

export async function loadMissionGuidance(floorId: string) {
  return (await loadGameplay(floorId)).guidance
}

export async function loadFloorSnapshot(saveId: string, floorId: string) {
  const { objects } = await requestFloor({ type: 'snapshot', saveId, floorId })
  if (!objects) throw new Error('Missing floor snapshot')
  return objects
}
