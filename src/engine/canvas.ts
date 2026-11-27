import kaplay from 'kaplay'
import { diffScene } from './reconcile.ts'
import { objectKey, type SceneObject } from './world.ts'

export function createCanvas(canvas: HTMLCanvasElement) {
  const game = kaplay({
    canvas, global: false, width: 960, height: 540,
    background: [18, 22, 31],
  })

  const spawn = (object: SceneObject) => game.add([
    game.pos(object.x, object.y),
    game.rect(object.width, object.height),
    game.color(95, 170, 177),
    game.z(object.layer),
  ])
  const handles = new Map<string, ReturnType<typeof spawn>>()
  let previous: readonly SceneObject[] = []

  function remove(object: SceneObject) {
    const key = objectKey(object)
    handles.get(key)?.destroy()
    handles.delete(key)
  }

  return {
    ready: new Promise<void>(resolve => game.onLoad(resolve)),
    apply(objects: readonly SceneObject[]) {
      const { removed, updated, added } = diffScene(previous, objects)
      for (const object of [...removed, ...updated]) remove(object)
      // shortcut: props are stateless shapes; update handles in place when behavior is added.
      for (const object of [...updated, ...added]) handles.set(objectKey(object), spawn(object))
      previous = objects
    },
    destroy: () => game.quit(),
  }
}
