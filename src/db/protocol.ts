import type { SceneObject } from '../engine/world.ts'

export type SnapshotRequest = { type: 'snapshot'; saveId: string; floorId: string }

export type RunnerReply =
  | { type: 'result'; objects: SceneObject[] }
  | { type: 'error'; message: string }
