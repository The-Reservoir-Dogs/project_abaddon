import { isSceneObject, type SceneObject } from '../engine/world.ts'
import type { RunnerReply, SnapshotRequest } from './protocol.ts'

export async function loadFloorSnapshot(saveId: string, floorId: string): Promise<SceneObject[]> {
  const worker = new Worker(new URL('./sql.worker.ts', import.meta.url), { type: 'module' })
  let timer: ReturnType<typeof setTimeout> | undefined

  try {
    return await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new Error('Floor startup timed out')), 15_000)
      worker.onerror = () => reject(new Error('Floor worker failed'))
      worker.onmessageerror = () => reject(new Error('Could not read floor worker reply'))
      worker.onmessage = ({ data }: MessageEvent<RunnerReply>) => {
        if (data?.type === 'error' && typeof data.message === 'string') reject(new Error(data.message))
        else if (data?.type === 'result' && Array.isArray(data.objects) && data.objects.every(isSceneObject)) resolve(data.objects)
        else reject(new Error('Invalid floor worker reply'))
      }
      worker.postMessage({ type: 'snapshot', saveId, floorId } satisfies SnapshotRequest)
    })
  } finally {
    clearTimeout(timer)
    worker.terminate()
  }
}
