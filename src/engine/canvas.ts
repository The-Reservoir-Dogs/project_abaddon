import { BoxGeometry, Mesh, MeshBasicMaterial, OrthographicCamera, Scene, WebGLRenderer } from 'three'
import { diffScene } from './reconcile.ts'
import { objectKey, type SceneObject } from './world.ts'

export function createCanvas(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl2', { antialias: true })
  if (!context) throw new Error('WebGL 2 is unavailable. Enable hardware acceleration or try another browser.')

  const renderer = new WebGLRenderer({ canvas, context })
  const scene = new Scene()
  const camera = new OrthographicCamera(-480, 480, 270, -270, 1, 4096)
  camera.position.set(480, 850, 770)
  camera.lookAt(480, 0, 270)
  renderer.setClearColor(0x12161f)

  const geometry = new BoxGeometry(1, 24, 1)
  const material = new MeshBasicMaterial({ color: 0x5fabb1 })
  const handles = new Map<string, Mesh>()
  let previous: readonly SceneObject[] = []

  function render() {
    renderer.render(scene, camera)
  }

  function resize() {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (!width || !height) return
    const halfWidth = 270 * width / height
    camera.left = -halfWidth
    camera.right = halfWidth
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(width, height, false)
    render()
  }

  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()

  return {
    apply(objects: readonly SceneObject[]) {
      const { removed, updated, added } = diffScene(previous, objects)
      for (const object of removed) {
        const key = objectKey(object)
        handles.get(key)?.removeFromParent()
        handles.delete(key)
      }
      for (const object of [...updated, ...added]) {
        const key = objectKey(object)
        let mesh = handles.get(key)
        if (!mesh) {
          mesh = new Mesh(geometry, material)
          handles.set(key, mesh)
          scene.add(mesh)
        }
        mesh.position.set(object.x + object.width / 2, 12, object.y + object.height / 2)
        mesh.scale.set(object.width, 1, object.height)
        mesh.renderOrder = object.layer
      }
      previous = objects
      render()
    },
    destroy() {
      observer.disconnect()
      scene.clear()
      handles.clear()
      geometry.dispose()
      material.dispose()
      renderer.dispose()
    },
  }
}
