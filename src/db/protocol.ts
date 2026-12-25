import type { SceneObject } from '../engine/world.ts'
import type { Guidance } from './gameplay.ts'
import type { FloorState } from './save-file.ts'

type FloorRequest = { saveId: string; floorId: string }
export type RunnerRequest =
  | { type: 'guidance'; floorId: string }
  | { type: 'export'; saveId: string }
  | { type: 'import'; saveId: string; floors: FloorState[] }
  | (FloorRequest &
      (
        | { type: 'snapshot' | 'reset' }
        | { type: 'run'; sql: string; checkpoint: string; nearLift: boolean }
      ))

export type QueryResult = {
  columns: string[]
  rows: unknown[][]
  affectedRows?: number
}

export type RunnerReply =
  | {
      type: 'result'
      objects?: SceneObject[]
      departed: boolean
      query?: QueryResult
      matched?: boolean
      refreshFailed?: boolean
    }
  | { type: 'guidance'; guidance: Guidance[] }
  | { type: 'export'; floors: FloorState[] }
  | { type: 'imported' }
  | { type: 'error'; message: string }
