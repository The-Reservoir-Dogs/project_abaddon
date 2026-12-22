import {
  AnimationMixer,
  Box3,
  Fog,
  Group,
  HemisphereLight,
  Mesh,
  PerspectiveCamera,
  PointLight,
  Ray,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { diffScene } from './reconcile.ts'
import {
  inRooms,
  overlap,
  wallSections,
  ceilingHeight,
  type FloorPlan,
  type Footprint,
} from './floor-plan.ts'
import { createFloorShell } from './floor-shell.ts'
import { readGamepad, type GamepadInput } from './gamepad.ts'
import { createProps } from './props.ts'
import { interactionRadius, walkNpc, type NpcMotion } from './wander.ts'
import { objectKey, type ObjectRef, type SceneObject } from './world.ts'

const turnLeft = 'arrowleft'
const turnRight = 'arrowright'
const runKey = 'shift'
const controls: Record<string, readonly [number, number]> = {
  a: [-1, 0],
  d: [1, 0],
  arrowup: [0, -1],
  w: [0, -1],
  arrowdown: [0, 1],
  s: [0, 1],
}

export function createCanvas(
  canvas: HTMLCanvasElement,
  initialPlan: FloorPlan,
  onFrame: (pad: GamepadInput | undefined) => void,
  gameplayActive: () => boolean,
) {
  const renderer = new WebGLRenderer({ canvas, antialias: true })
  const haze = 0x28384b
  renderer.setClearColor(haze)
  const scene = new Scene()
  scene.fog = new Fog(haze, 350, 1000)
  const camera = new PerspectiveCamera(65, 1, 2, 1200)
  scene.add(new HemisphereLight(0xc3dcff, 0xa6adb8, 3.55))
  const light = new PointLight(0xe2e8f0, 58000, 340, 2)
  scene.add(light)
  const loader = new GLTFLoader()
  loader.setMeshoptDecoder(MeshoptDecoder)
  const props = createProps(loader)
  const avatar = new Group()
  avatar.visible = false
  scene.add(avatar)
  let avatarCleanup: (() => void) | undefined
  let animateAvatar = (_dt: number, _moving: boolean, _running: boolean) => {}
  let destroyed = false
  const avatarReady = loader
    .loadAsync(
      `${import.meta.env.BASE_URL}assets/ground-floor/charcter/cyber-brawler/cyber-brawler.glb`,
    )
    .then(({ scene: model, animations }) => {
      const dispose = () =>
        model.traverse((node) => {
          if (!(node instanceof Mesh)) return
          node.geometry.dispose()
          for (const material of Array.isArray(node.material)
            ? node.material
            : [node.material]) {
            material.map?.dispose()
            material.dispose()
          }
        })
      if (destroyed) return dispose()
      const bounds = new Box3().setFromObject(model)
      const scale = 66 / (bounds.max.y - bounds.min.y)
      const center = bounds.getCenter(new Vector3())
      model.scale.multiplyScalar(scale)
      model.position.set(
        -center.x * scale,
        -bounds.min.y * scale,
        -center.z * scale,
      )
      avatar.add(model)
      const mixer = new AnimationMixer(model)
      const idle = mixer.clipAction(
        animations.find((clip) => clip.name.endsWith('|Idle'))!,
      )
      const walk = mixer.clipAction(
        animations.find((clip) => clip.name.endsWith('|Walk'))!,
      )
      const run = mixer.clipAction(
        animations.find((clip) => clip.name.endsWith('|Run'))!,
      )
      let action = idle.play()
      animateAvatar = (dt, moving, running) => {
        const next = moving ? (running ? run : walk) : idle
        if (action !== next) {
          action.fadeOut(0.14)
          next.reset().fadeIn(0.14).play()
          action = next
        }
        mixer.update(dt)
      }
      avatarCleanup = () => {
        mixer.stopAllAction()
        dispose()
      }
    })

  const ready = Promise.all([avatarReady, props.ready])
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const keys = new Set<string>()
  const listeners = new AbortController()
  const { signal } = listeners
  window.addEventListener(
    'keydown',
    (event) => {
      const key = event.key.toLowerCase()
      if (key === 'escape') releaseMouse()
      if (
        document.activeElement !== canvas ||
        !gameplayActive() ||
        (!Object.hasOwn(controls, key) &&
          key !== turnLeft &&
          key !== turnRight &&
          key !== runKey)
      )
        return
      event.preventDefault()
      keys.add(key)
    },
    { signal },
  )
  window.addEventListener(
    'keyup',
    (event) => keys.delete(event.key.toLowerCase()),
    { signal },
  )
  let mouseLook = false
  const releaseMouse = () => {
    mouseLook = false
    if (document.pointerLockElement === canvas) document.exitPointerLock()
  }
  window.addEventListener(
    'blur',
    () => {
      keys.clear()
      releaseMouse()
    },
    { signal },
  )
  canvas.addEventListener(
    'blur',
    () => {
      keys.clear()
      releaseMouse()
    },
    { signal },
  )
  canvas.addEventListener(
    'click',
    () => {
      if (!gameplayActive()) return
      canvas.focus()
      if (mouseLook) return
      mouseLook = true
      if (document.pointerLockElement !== canvas) {
        try {
          const capture = canvas.requestPointerLock?.()
          void capture?.catch(() => {})
        } catch (error) {
          if (!(error instanceof DOMException)) throw error
        }
      }
    },
    { signal },
  )
  document.addEventListener(
    'pointerlockchange',
    () => {
      mouseLook = document.pointerLockElement === canvas && gameplayActive()
      if (!mouseLook) releaseMouse()
    },
    { signal },
  )
  document.addEventListener(
    'mousemove',
    (event) => {
      if (
        !mouseLook ||
        !gameplayActive() ||
        (document.pointerLockElement !== canvas && event.target !== canvas)
      )
        return
      heading += event.movementX * 0.0028
      pitch = Math.max(-0.28, Math.min(0.47, pitch + event.movementY * 0.0028))
    },
    { signal },
  )

  const handles = new Map<
    string,
    {
      object: SceneObject
      visual: ReturnType<typeof props.build>
      opening: number
    }
  >()
  const npcs = new Map<string, NpcMotion>()
  let previous: readonly SceneObject[] = []
  let initialized = false
  let player: SceneObject | undefined
  let position = { x: 0, y: 0 }
  let heading = 0
  let pitch = 0
  let plan = initialPlan
  let shell: ReturnType<typeof createFloorShell> | undefined
  let walls: Footprint[] = []
  let viewWalls: Box3[] = []

  function usePlan(next: FloorPlan) {
    shell?.root.removeFromParent()
    shell?.dispose()
    plan = next
    shell = createFloorShell(next)
    scene.add(shell.root)
    const sections = [...wallSections(next)]
    walls = sections.filter((section) => !section.portal)
    viewWalls = sections.map(
      ({ x, y, width, height, portal }) =>
        new Box3(
          new Vector3(x, portal ? 128 : 0, y),
          new Vector3(x + width, ceilingHeight, y + height),
        ),
    )
    heading = 0
    pitch = 0
  }
  usePlan(initialPlan)

  function distanceToPlayer(object: SceneObject, at: { x: number; y: number }) {
    if (!player) return Infinity
    const dx = Math.max(
      at.x - position.x - player.width,
      position.x - at.x - object.width,
      0,
    )
    const dy = Math.max(
      at.y - position.y - player.height,
      position.y - at.y - object.height,
      0,
    )
    return Math.hypot(dx, dy)
  }

  function canMove(
    object: SceneObject,
    at: { x: number; y: number },
    x: number,
    y: number,
  ) {
    const footprint = { x, y, width: object.width, height: object.height }
    const before = { ...footprint, ...at }
    if (!inRooms(plan, footprint)) {
      if (inRooms(plan, before)) return false
      const closestRoom = (px: number, py: number) =>
        Math.min(
          ...plan.rooms.map((room) =>
            Math.hypot(
              Math.max(room.x - px, px - room.x - room.width + object.width, 0),
              Math.max(
                room.y - py,
                py - room.y - room.height + object.height,
                0,
              ),
            ),
          ),
        )
      if (closestRoom(x, y) >= closestRoom(at.x, at.y)) return false
    }
    return (
      !walls.some((wall) => overlap(footprint, wall) > overlap(before, wall)) &&
      !previous.some(
        (prop) =>
          prop !== object &&
          prop.solid &&
          overlap(footprint, prop) > overlap(before, prop),
      )
    )
  }

  const target = new Vector3()
  const shoulder = new Vector3()
  const eye = new Vector3()
  const ray = new Ray()
  const hit = new Vector3()
  function followCamera(x: number, z: number) {
    target.set(x + Math.sin(heading) * 26, 53, z - Math.cos(heading) * 26)
    const radius = 120 * Math.cos(pitch)
    eye.set(
      x - Math.sin(heading) * radius,
      108 + 120 * Math.sin(pitch),
      z + Math.cos(heading) * radius,
    )
    shoulder.set(x, 65, z)
    ray.set(shoulder, hit.copy(eye).sub(shoulder).normalize())
    let distance = eye.distanceTo(shoulder)
    for (const wall of viewWalls) {
      if (ray.intersectBox(wall, hit))
        distance = Math.min(distance, shoulder.distanceTo(hit) - 5)
    }
    if (distance < 38) {
      target.set(x, 54, z)
      eye.set(x, 132, z + 0.01)
      camera.position.copy(eye)
    } else ray.at(distance, camera.position)
    camera.lookAt(target)
    camera.updateMatrixWorld()
    light.position.set(x, 133, z)
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas
    if (!width || !height) return
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
    renderer.setSize(width, height, false)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()

  let lastFrame = performance.now()
  let time = 0
  renderer.setAnimationLoop((now) => {
    const elapsed = now - lastFrame
    if (!initialized || elapsed < 1000 / 60 - 1) return
    const dt = Math.min(elapsed / 1000, 0.05)
    lastFrame = now
    time += dt
    let dx = 0
    let dy = 0
    for (const key of keys) {
      const direction = controls[key]
      if (!direction) continue
      dx += direction[0]
      dy += direction[1]
    }
    const pad = document.hasFocus() ? readGamepad() : undefined
    let turn = Number(keys.has(turnRight)) - Number(keys.has(turnLeft))
    if (pad && gameplayActive()) {
      const axis = (value = 0) => (Math.abs(value) > 0.25 ? value : 0)
      if (!dx && !dy) {
        dx =
          Number(pad.buttons[15]?.pressed) - Number(pad.buttons[14]?.pressed) ||
          axis(pad.axes[0])
        dy =
          Number(pad.buttons[13]?.pressed) - Number(pad.buttons[12]?.pressed) ||
          axis(pad.axes[1])
      }
      turn ||= axis(pad.axes[2])
    }
    heading += turn * dt * 1.9
    if (player) {
      const running = keys.has(runKey)
      const step =
        ((running ? 400 : 230) * dt) / Math.max(1, Math.hypot(dx, dy))
      const vx = (Math.cos(heading) * dx - Math.sin(heading) * dy) * step
      const vz = (Math.sin(heading) * dx + Math.cos(heading) * dy) * step
      const beforeX = position.x
      const beforeY = position.y
      if (vx && canMove(player, position, position.x + vx, position.y))
        position.x += vx
      if (vz && canMove(player, position, position.x, position.y + vz))
        position.y += vz
      const moving = beforeX !== position.x || beforeY !== position.y
      if (moving)
        avatar.rotation.y = Math.atan2(
          position.x - beforeX,
          position.y - beforeY,
        )
      const x = position.x + player.width / 2
      const z = position.y + player.height / 2
      avatar.position.set(x, 0.6, z)
      animateAvatar(
        reducedMotion.matches ? 0 : dt,
        moving && !reducedMotion.matches,
        running,
      )
      followCamera(x, z)
    }
    const animationTime = reducedMotion.matches ? 0 : time
    props.pulse(animationTime)
    for (const [key, handle] of handles) {
      const { object, visual } = handle
      const { attrs } = object
      const npc = npcs.get(key)
      const walking =
        npc &&
        attrs &&
        'behavior' in attrs &&
        walkNpc(
          npc,
          object,
          attrs,
          dt,
          distanceToPlayer(object, npc) <= interactionRadius,
          (x, y) => canMove(object, npc, x, y),
        )
      const at = npc ?? object
      visual.root.position.set(
        at.x + object.width / 2,
        0.6,
        at.y + object.height / 2,
      )
      if (attrs && 'doorState' in attrs) {
        const open = Number(attrs.doorState === 'open')
        const step = dt / 0.55
        handle.opening = reducedMotion.matches
          ? open
          : handle.opening +
            Math.max(-step, Math.min(step, open - handle.opening))
      }
      visual.root.visible =
        visual.root.position.distanceToSquared(camera.position) < 900 ** 2
      if (!visual.root.visible) continue
      visual.animate(
        animationTime,
        reducedMotion.matches ? 0 : dt,
        handle.opening,
        Boolean(walking && !reducedMotion.matches),
        [0, -Math.PI / 2, Math.PI / 2, Math.PI][npc?.direction ?? 0],
      )
    }
    renderer.render(scene, camera)
    onFrame(pad)
  })

  return {
    ready,
    roomLabel() {
      if (!player) return undefined
      const x = position.x + player.width / 2
      const y = position.y + player.height / 2
      return plan.rooms.find(
        (room) =>
          x >= room.x &&
          x < room.x + room.width &&
          y >= room.y &&
          y < room.y + room.height,
      )?.label
    },
    apply(objects: readonly SceneObject[], nextPlan = plan) {
      initialized = true
      if (nextPlan !== plan) usePlan(nextPlan)
      const { removed, updated, added } = diffScene(previous, objects)
      for (const object of removed) {
        const key = objectKey(object)
        handles.get(key)?.visual.root.removeFromParent()
        handles.delete(key)
        npcs.delete(key)
      }
      for (const object of [...updated, ...added]) {
        const key = objectKey(object)
        const old = handles.get(key)
        old?.visual.root.removeFromParent()
        if (object.kind !== 'npc') npcs.delete(key)
        if (object.kind === 'player') {
          handles.delete(key)
          continue
        }
        if (
          object.kind === 'npc' &&
          (!old || old.object.x !== object.x || old.object.y !== object.y)
        )
          npcs.set(key, { x: object.x, y: object.y })
        else if (
          object.kind === 'npc' &&
          JSON.stringify(old?.object.attrs) !== JSON.stringify(object.attrs)
        ) {
          const npc = npcs.get(key)
          if (npc) npc.target = undefined
        }
        const visual = props.build(object)
        scene.add(visual.root)
        const opening =
          old?.opening ??
          Number(
            Boolean(
              object.attrs &&
              'doorState' in object.attrs &&
              object.attrs.doorState === 'open',
            ),
          )
        handles.set(key, { object, visual, opening })
      }
      previous = objects
      const next = objects.find((object) => object.kind === 'player')
      if (
        next &&
        (next.id !== player?.id || next.x !== player.x || next.y !== player.y)
      ) {
        position = { x: next.x, y: next.y }
        avatar.rotation.y = Math.PI - heading
      }
      player = next
      avatar.visible = Boolean(next)
    },
    nearest(action: string, target?: ObjectRef) {
      if (!player) return undefined
      let closest: SceneObject | undefined
      let distance = interactionRadius
      for (const object of previous) {
        if (target && objectKey(object) !== objectKey(target)) continue
        if (
          action === 'inspect'
            ? object.kind === 'player'
            : object.ctaKey !== action
        )
          continue
        const at = npcs.get(objectKey(object)) ?? object
        const next = distanceToPlayer(object, at)
        if (next <= distance) {
          const start = new Vector3(
            position.x + player.width / 2,
            55,
            position.y + player.height / 2,
          )
          const end = new Vector3(
            at.x + object.width / 2,
            55,
            at.y + object.height / 2,
          )
          if (behindWall(start, end)) continue
          closest = object
          distance = next
        }
      }
      return closest
    },
    anchor(target: ObjectRef, edge: 'top' | 'bottom' = 'top') {
      const visual = handles.get(objectKey(target))?.visual
      if (!visual) return undefined
      const point = visual.root.position.clone()
      point.y += edge === 'top' ? visual.top : Math.min(32, visual.top)
      if (behindWall(camera.position, point)) return undefined
      point.project(camera)
      if (point.z < -1 || point.z > 1) return undefined
      const box = canvas.getBoundingClientRect()
      return {
        x: box.left + ((point.x + 1) * box.width) / 2,
        y: box.top + ((1 - point.y) * box.height) / 2,
      }
    },
    closeLift() {
      return reducedMotion.matches ? 0 : 560
    },
    destroy() {
      if (destroyed) return
      destroyed = true
      renderer.setAnimationLoop(null)
      observer.disconnect()
      releaseMouse()
      listeners.abort()
      shell?.dispose()
      props.dispose()
      avatarCleanup?.()
      scene.clear()
      renderer.dispose()
    },
  }

  function behindWall(start: Vector3, end: Vector3) {
    const distance = start.distanceTo(end)
    ray.set(start, hit.copy(end).sub(start).normalize())
    return viewWalls.some(
      (wall) =>
        ray.intersectBox(wall, hit) && start.distanceTo(hit) < distance - 1,
    )
  }
}
