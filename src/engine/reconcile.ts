import { objectKey } from './world.ts'
import type { SceneObject } from './world.ts'

function sameObject(before: SceneObject, after: SceneObject): boolean {
  return (
    (Object.keys(after) as (keyof SceneObject)[]).every(
      (key) => key === 'attrs' || before[key] === after[key],
    ) && JSON.stringify(before.attrs) === JSON.stringify(after.attrs)
  )
}

export function diffScene(
  before: readonly SceneObject[],
  after: readonly SceneObject[],
) {
  const previous = new Map(before.map((object) => [objectKey(object), object]))
  const removed: SceneObject[] = []
  const updated: SceneObject[] = []
  const added: SceneObject[] = []

  for (const object of after) {
    const key = objectKey(object)
    const old = previous.get(key)
    if (!old) added.push(object)
    else if (!sameObject(old, object)) updated.push(object)
    previous.delete(key)
  }

  for (const object of previous.values()) removed.push(object)
  return { removed, updated, added }
}
