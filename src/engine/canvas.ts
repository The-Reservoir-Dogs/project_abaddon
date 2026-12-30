import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import {
  Box3,
  Fog,
  Group,
  HemisphereLight,
  DirectionalLight,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  PerspectiveCamera,
  PointLight,
  PCFShadowMap,
  Ray,
  Scene,
  Vector3,
  WebGLRenderer,
  ACESFilmicToneMapping,
  PMREMGenerator,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createCeiling } from './ceiling.ts'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { diffScene } from './reconcile.ts'
import {
  inRooms,
  overlap,
  wallSections,
  ceilingHeight,
  type FloorPlan,
  type Footprint,
} from './floor-plan.ts'
import { softwareRenderer } from './render-tier.ts'
import { createFloorShell } from './floor-shell.ts'
import { shellBuffer } from './floor-shell.ts'
import {
  furnitureOverlap,
  planShellGrid,
  shellBlocks,
  wallBetween,
  type ShellGrid,
} from './shell-grid.ts'
import {
  cameraRelative,
  createCameraMotion,
  updateCameraMotion,
  lookAround,
  setFirstPersonBody,
  setFirstPersonView,
} from './first-person.ts'
import {
  floorMovement,
  isCameraKey,
  isMovementKey,
  lookInput,
  readGamepad,
  type GamepadInput,
} from './gamepad.ts'
import {
  chippedSpeed,
  createCharacters,
  staffModel,
  turnToward,
} from './characters.ts'
import { createProps } from './props.ts'
import {
  bodyClear,
  interactionRadius,
  walkNpc,
  type NpcMotion,
} from './wander.ts'
import { createSiren } from './siren.ts'
import { objectKey, type ObjectRef, type SceneObject } from './world.ts'
import { insideCabin, liftDoorway, solidParts } from './lift.ts'
import { passageCorrection } from './passage.ts'
import { routeField, traceRoute, type RouteField } from './route.ts'

const lockedLookScale = 0.5

export function createCanvas(
  canvas: HTMLCanvasElement,
  initialPlan: FloorPlan,
  onFrame: (pad: GamepadInput | undefined) => void,
  gameplayActive: () => boolean,
) {
  const software = softwareRenderer
  const renderer = new WebGLRenderer({
    canvas,
    antialias: !software,
    powerPreference: 'high-performance',
  })
  const haze = 0x0b1220
  renderer.setClearColor(haze)
  const scene = new Scene()
  scene.fog = new Fog(haze, 800, 1250)
  if (!software) {
    renderer.toneMapping = ACESFilmicToneMapping
    renderer.toneMappingExposure = 1
    renderer.shadowMap.type = PCFShadowMap
    const pmrem = new PMREMGenerator(renderer)
    const room = new RoomEnvironment()
    scene.environment = pmrem.fromScene(room, 0.04).texture
    scene.environmentIntensity = 0.26
    room.dispose()
    pmrem.dispose()
  }
  const camera = new PerspectiveCamera(74, 1, 4, 1300)
  const skylight = new HemisphereLight(
    0xb8ccef,
    0x263956,
    software ? 0.95 : 1.1,
  )
  scene.add(skylight)
  const key = new DirectionalLight(0xcddfff, software ? 1.15 : 1.4)
  key.position.set(-600, 900, -300)
  key.shadow.mapSize.set(1536, 1536)
  key.shadow.bias = -0.00015
  key.shadow.normalBias = 1.4
  key.shadow.intensity = 0.72
  key.shadow.radius = 1.6
  Object.assign(key.shadow.camera, {
    left: -850,
    right: 850,
    top: 770,
    bottom: -770,
    near: 50,
    far: 1600,
  })
  key.shadow.camera.updateProjectionMatrix()
  scene.add(key.target)
  scene.add(key)
  const light = new PointLight(0xd6e7ff, 16000, 215, 2)
  scene.add(light)
  const accents = new Group()
  scene.add(accents)
  const siren = createSiren()
  let blackout = false
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const props = createProps(loader)
  const characters = createCharacters(loader)
  const hero = characters.spawnPlayer()
  hero.root.visible = false
  scene.add(hero.root)
  const ready = Promise.all([hero.ready, props.ready])
  let destroyed = false
  const staff = new Map<string, ReturnType<typeof characters.spawn>>()
  scene.add(props.root)
  let viewAngle = { yaw: 0, pitch: 0 }
  const cameraMotion = createCameraMotion()
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const keys = new Set<string>()
  const listeners = new AbortController()
  const { signal } = listeners
  const mouseLocked = () => document.pointerLockElement === canvas
  let drag: { id: number; x: number; y: number } | undefined
  const hasWorldFocus = () =>
    document.activeElement === canvas ||
    document.activeElement === document.body
  window.addEventListener(
    'keydown',
    (event) => {
      const key = event.key.toLowerCase()
      if (
        !hasWorldFocus() ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.defaultPrevented ||
        !gameplayActive() ||
        !(isMovementKey(key) || isCameraKey(key))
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
  window.addEventListener('blur', () => keys.clear(), { signal })
  canvas.addEventListener('blur', () => keys.clear(), { signal })
  canvas.addEventListener(
    'pointerdown',
    (event) => {
      if (!gameplayActive() || event.button !== 0 || drag) return
      canvas.focus()
      if (mouseLocked()) return
      canvas.setPointerCapture(event.pointerId)
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY }
    },
    { signal },
  )
  canvas.addEventListener(
    'click',
    (event) => {
      if (
        !gameplayActive() ||
        mouseLocked() ||
        (event as PointerEvent).pointerType === 'touch'
      )
        return
      void canvas.requestPointerLock?.()?.catch(() => {})
    },
    { signal },
  )
  canvas.addEventListener(
    'pointermove',
    (event) => {
      if (!gameplayActive()) return
      if (mouseLocked()) {
        viewAngle = lookAround(
          viewAngle,
          event.movementX * lockedLookScale,
          event.movementY * lockedLookScale,
        )
        return
      }
      if (drag?.id !== event.pointerId) return
      viewAngle = lookAround(
        viewAngle,
        event.clientX - drag.x,
        event.clientY - drag.y,
      )
      drag.x = event.clientX
      drag.y = event.clientY
    },
    { signal },
  )
  canvas.addEventListener(
    'lostpointercapture',
    () => {
      drag = undefined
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
  let plan = initialPlan
  let shell: ReturnType<typeof createFloorShell> | undefined
  let ceiling: ReturnType<typeof createCeiling> | undefined
  let satin = false
  let walls: Footprint[] = []
  let viewWalls: Box3[] = []
  let grid: ShellGrid | undefined
  let running = false
  let riding = false
  let guidance:
    | {
        scene: readonly SceneObject[]
        object: SceneObject
        room: FloorPlan['rooms'][number] | undefined
        grid: ShellGrid | undefined
        field: RouteField | undefined
      }
    | undefined

  function usePlan(next: FloorPlan) {
    blackout = false
    riding = false
    for (const { userData } of [skylight, key, scene]) delete userData.full
    Object.assign(cameraMotion, createCameraMotion())
    const isGround = next.shell?.asset === 'ground-floor-shell'
    const shaded = isGround && !software
    skylight.intensity = isGround
      ? software
        ? 0.92
        : 0.86
      : software
        ? 0.95
        : 1.1
    key.color.setHex(isGround ? 0xd8e8ff : 0xcddfff)
    key.intensity = isGround ? (software ? 1.08 : 1.65) : software ? 1.15 : 1.4
    key.position.set(
      ...((isGround ? [420, 1050, 360] : [-600, 900, -300]) as [
        number,
        number,
        number,
      ]),
    )
    key.target.position.set(isGround ? 720 : 0, 0, isGround ? 560 : 0)
    key.castShadow = shaded
    renderer.shadowMap.enabled = shaded
    scene.environmentIntensity = isGround ? 0.34 : 0.26
    light.intensity = isGround ? 8200 : 16000
    grid = undefined
    if (next.shell) {
      const authored = next.shell
      shellBuffer(authored.asset)
        .then((buffer) => {
          if (plan === next) grid = planShellGrid(buffer, authored)
        })
        .catch(() => undefined)
    }
    shell?.root.removeFromParent()
    shell?.dispose()
    plan = next
    shell = createFloorShell(next)
    satin = false
    scene.add(shell.root)
    ceiling?.root.removeFromParent()
    ceiling?.dispose()
    ceiling = createCeiling(next)
    scene.add(ceiling.root)
    accents.clear()
    if (!software) {
      for (const {
        x,
        y = ceiling.height - 32,
        z,
        tint,
        intensity,
        range,
      } of ceiling.fixtures) {
        const glow = new PointLight(tint, intensity, range, 2)
        glow.position.set(x, y, z)
        accents.add(glow)
      }
    }
    const sections = [...wallSections(next)]
    walls = sections.filter((section) => !section.portal)
    viewWalls = sections.map(
      ({ x, y, width, height, portal }) =>
        new Box3(
          new Vector3(x, portal ? 128 : 0, y),
          new Vector3(x + width, ceilingHeight, y + height),
        ),
    )
  }
  usePlan(initialPlan)

  function dimLights() {
    const level = blackout ? 0.18 : 1
    const scale = (item: {
      intensity: number
      userData: Record<string, unknown>
    }) => {
      item.userData.full ??= item.intensity
      item.intensity = Number(item.userData.full) * level
    }
    for (const lamp of [skylight, key, ...accents.children])
      scale(lamp as PointLight)
    scene.userData.full ??= scene.environmentIntensity
    scene.environmentIntensity = scene.userData.full * level
    ceiling?.root.traverse((node) => {
      if (!(node instanceof Mesh)) return
      node.material.userData.full ??= node.material.emissiveIntensity
      node.material.emissiveIntensity = node.material.userData.full * level
    })
  }

  function distanceBetween(a: Footprint, b: Footprint) {
    return Math.hypot(
      Math.max(b.x - a.x - a.width, a.x - b.x - b.width, 0),
      Math.max(b.y - a.y - a.height, a.y - b.y - b.height, 0),
    )
  }

  function distanceToPlayer(object: SceneObject, at: { x: number; y: number }) {
    if (!player) return Infinity
    const { width, height } = object
    return distanceBetween(
      { ...position, width: player.width, height: player.height },
      { x: at.x, y: at.y, width, height },
    )
  }

  function roomAt({ x, y }: { x: number; y: number }) {
    return plan.rooms.find(
      (room) =>
        x >= room.x &&
        x < room.x + room.width &&
        y >= room.y &&
        y < room.y + room.height,
    )
  }

  function objectsBlock(
    object: SceneObject,
    footprint: Footprint,
    before: Footprint,
  ) {
    return previous.some(
      (prop) =>
        prop !== object &&
        prop.solid &&
        solidParts(prop).some(
          (part) => overlap(footprint, part) > overlap(before, part),
        ),
    )
  }

  function canMove(
    object: SceneObject,
    at: { x: number; y: number },
    x: number,
    y: number,
  ) {
    const footprint = { x, y, width: object.width, height: object.height }
    const before = { ...footprint, ...at }
    if (
      !bodyClear(centre(object, at), centre(object, { x, y }), bodies(object))
    )
      return false
    if (plan.shell) {
      if (grid && shellBlocks(grid, footprint) && !shellBlocks(grid, before))
        return false
      if (grid) {
        const blocked = furnitureOverlap(grid, footprint)
        if (blocked && blocked > furnitureOverlap(grid, before)) return false
      }
      return !objectsBlock(object, footprint, before)
    }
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
      !objectsBlock(object, footprint, before) &&
      bodyClear(centre(object, at), centre(object, { x, y }), bodies(object))
    )
  }

  function satinShell(root: Object3D) {
    let found = false
    root.traverse((node) => {
      if (!(node instanceof Mesh)) return
      for (const material of [node.material].flat())
        if (
          material instanceof MeshStandardMaterial &&
          /wall|cap|floor|ring/i.test(material.name)
        ) {
          if (!material.map) {
            material.roughness = 0.5
            material.metalness = 0.18
          }
          found = true
        }
    })
    return found
  }

  function stepPlayer(object: SceneObject, axis: 'x' | 'y', amount: number) {
    if (!amount) return
    const cross = axis === 'x' ? 'y' : 'x'
    const next = { ...position, [axis]: position[axis] + amount }
    if (canMove(object, position, next.x, next.y)) {
      position[axis] = next[axis]
      return
    }
    const area = { ...next, width: object.width, height: object.height }
    const blockedByShell = Boolean(grid && shellBlocks(grid, area))
    if (
      !blockedByShell &&
      yieldToPlayer(object, next, axis, Math.abs(amount)) &&
      canMove(object, position, next.x, next.y)
    ) {
      position[axis] = next[axis]
      return
    }
    const liftDoors = previous
      .filter(({ kind }) => kind === 'elevator')
      .map(liftDoorway)
      .filter((door) => overlap(area, door))
    if (!plan.shell || !(blockedByShell || liftDoors.length)) return
    const correction = passageCorrection(
      area,
      [...plan.shell.doors, ...liftDoors],
      axis,
      Math.abs(amount),
    )
    const side = { ...position, [cross]: position[cross] + correction }
    if (!correction || !canMove(object, position, side.x, side.y)) return
    // Only accept the nudge if it also clears the requested forward movement.
    next[cross] = side[cross]
    if (canMove(object, side, next.x, next.y)) position = next
  }

  function yieldToPlayer(
    moving: SceneObject,
    next: { x: number; y: number },
    axis: 'x' | 'y',
    amount: number,
  ) {
    const from = centre(moving, position)
    const to = centre(moving, next)
    const lateral = axis === 'x' ? 'y' : 'x'
    for (const [key, { object }] of handles) {
      const attrs = object.attrs
      if (
        object.kind !== 'npc' ||
        !attrs ||
        !('behavior' in attrs) ||
        attrs.behavior !== 'wander'
      )
        continue
      const npc = npcs.get(key)
      if (!npc) continue
      const at = centre(object, npc)
      if (bodyClear(from, to, [at])) continue
      const side = Math.sign(at[lateral] - from[lateral]) || 1
      const gap = Math.min(2.5, amount)
      // A wandering NPC pauses when approached. Give the closest blocker a
      // safe side step instead of leaving them parked in the player's path.
      for (const dir of [side, -side]) {
        const target = { ...npc, [lateral]: npc[lateral] + dir * gap }
        const after = centre(object, target)
        if (
          Math.hypot(after.x - to.x, after.y - to.y) <=
          Math.hypot(at.x - to.x, at.y - to.y)
        )
          continue
        if (!canMove(object, npc, target.x, target.y)) continue
        npc[lateral] = target[lateral]
        npc.target = undefined
        npc.away = true
        npc.heading = Math.atan2(
          lateral === 'x' ? dir : 0,
          lateral === 'y' ? dir : 0,
        )
        return true
      }
    }
    return false
  }

  function centre(
    object: { width: number; height: number },
    at: { x: number; y: number },
  ) {
    return { x: at.x + object.width / 2, y: at.y + object.height / 2 }
  }

  function bodies(except: SceneObject) {
    const out: { x: number; y: number }[] = []
    if (player && except !== player) out.push(centre(player, position))
    for (const { object } of handles.values()) {
      if (object === except || object.kind !== 'npc') continue
      out.push(centre(object, npcs.get(objectKey(object)) ?? object))
    }
    return out
  }

  const ray = new Ray()
  const hit = new Vector3()
  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas
    if (!width || !height) return
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(software ? 0.5 : Math.min(devicePixelRatio, 1.5))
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
    const pad = document.hasFocus() ? readGamepad() : undefined
    const active = gameplayActive()
    if (!active && mouseLocked()) document.exitPointerLock()
    const movementKeys = active && hasWorldFocus() ? keys : []
    if (active) {
      const look = lookInput(movementKeys, pad)
      if (look.x || look.y)
        viewAngle = lookAround(viewAngle, look.x * dt * 300, look.y * dt * 300)
    }
    if (riding)
      viewAngle = {
        yaw: turnToward(
          viewAngle.yaw,
          Math.PI,
          reducedMotion.matches ? 1 : dt,
          reducedMotion.matches ? 100 : 6,
        ),
        pitch: 0,
      }
    const move = cameraRelative(
      floorMovement(movementKeys, active ? pad : undefined),
      viewAngle.yaw,
    )
    if (player) {
      const sprint =
        active && (keys.has('shift') || Boolean(pad?.buttons[10]?.pressed))
      const speed = sprint ? 320 : 200
      const vx = move.x * speed * dt
      const vz = move.y * speed * dt
      const beforeX = position.x
      const beforeY = position.y
      const steps = Math.ceil(Math.max(Math.abs(vx), Math.abs(vz)) / 4)
      for (let step = 0; step < steps; step++) {
        stepPlayer(player, 'x', vx / steps)
        stepPlayer(player, 'y', vz / steps)
      }
      const dx = position.x - beforeX
      const dy = position.y - beforeY
      const moved = Math.hypot(dx, dy)
      running = sprint && moved > 0
      const at = centre(player, position)
      const deckY = plan.shell?.deckY ?? 0.6
      const localTravel = cameraRelative({ x: dx, y: dy }, -viewAngle.yaw)
      updateCameraMotion(cameraMotion, {
        ...localTravel,
        dt,
        enabled: active && !reducedMotion.matches,
      })
      setFirstPersonView(camera, at, deckY, viewAngle, cameraMotion)
      setFirstPersonBody(hero.root, at, deckY, viewAngle.yaw)
      const forward = cameraRelative({ x: 0, y: -1 }, viewAngle.yaw)
      const backward = dx * forward.x + dy * forward.y < -0.001
      hero.update(
        reducedMotion.matches ? 0 : dt,
        reducedMotion.matches ? 0 : (moved / dt) * (backward ? -1 : 1),
        moved > 0 && !reducedMotion.matches
          ? running
            ? 'Run'
            : 'Walk'
          : 'Idle',
      )
      light.position.set(at.x, 110, at.y)
    }
    const animationTime = reducedMotion.matches ? 0 : time
    props.pulse(animationTime)
    props.sync()
    for (const [key, handle] of handles) {
      if (handle.visual.still) continue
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
      const body = staff.get(key)
      if (body) {
        body.root.position.set(
          at.x + object.width / 2,
          plan.shell?.deckY ?? 0.6,
          at.y + object.height / 2,
        )
        if (npc?.heading !== undefined)
          body.root.rotation.y = turnToward(
            body.root.rotation.y,
            npc.heading,
            reducedMotion.matches ? 1 : dt,
            reducedMotion.matches ? 100 : 6,
          )
        body.update(
          reducedMotion.matches ? 0 : dt,
          walking && !reducedMotion.matches && attrs && 'speed' in attrs
            ? Math.min(attrs.speed, chippedSpeed)
            : 0,
        )
      }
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
      visual.look(grid)
      visual.root.visible =
        object.kind !== 'npc' &&
        visual.root.position.distanceToSquared(camera.position) < 1100 ** 2
      if (!visual.root.visible) continue
      visual.animate(
        animationTime,
        reducedMotion.matches ? 0 : dt,
        handle.opening,
        Boolean(walking && !reducedMotion.matches),
        [0, -Math.PI / 2, Math.PI / 2, Math.PI][npc?.direction ?? 0],
      )
    }
    siren.update(
      Math.min(
        ...previous
          .filter(
            ({ attrs }) =>
              attrs && 'status' in attrs && attrs.status === 'triggered',
          )
          .map((object) => distanceToPlayer(object, object)),
      ),
    )
    if (!satin && shell && !software) satin = satinShell(shell.root)
    if (!canvas.hidden) renderer.render(scene, camera)
    onFrame(pad)
  })

  return {
    ready,
    currentRoom() {
      return player && roomAt(centre(player, position))
    },
    apply(objects: readonly SceneObject[], nextPlan = plan) {
      initialized = true
      if (nextPlan !== plan) usePlan(nextPlan)
      const dark = objects.some(
        ({ assetKey, attrs }) =>
          assetKey === 'power-distribution-unit' &&
          attrs &&
          'powerState' in attrs &&
          attrs.powerState === 'off',
      )
      if (dark !== blackout) {
        blackout = dark
        dimLights()
      }
      const { removed, updated, added } = diffScene(previous, objects)
      for (const object of removed) {
        const key = objectKey(object)
        handles.get(key)?.visual.root.removeFromParent()
        handles.get(key)?.visual.release()
        handles.delete(key)
        npcs.delete(key)
        staff.get(key)?.dispose()
        staff.delete(key)
      }
      for (const object of [...updated, ...added]) {
        const key = objectKey(object)
        const old = handles.get(key)
        old?.visual.root.removeFromParent()
        old?.visual.release()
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
        if (object.kind === 'npc') {
          visual.root.visible = false
          if (!staff.has(key)) {
            const body = characters.spawn(
              staffModel(
                object.attrs && 'avatar' in object.attrs
                  ? object.attrs.avatar
                  : '',
                object.id,
              ),
              'chipped',
              object.id,
            )
            scene.add(body.root)
            staff.set(key, body)
          }
        }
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
        Object.assign(cameraMotion, createCameraMotion())
      }
      player = next
      hero.root.visible = Boolean(next)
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
    view() {
      if (!player) return undefined
      return {
        ...centre(player, position),
        yaw: viewAngle.yaw,
        running,
        plan,
        grid,
        objects: [...handles].map(([key, { object }]) => ({
          object,
          at: npcs.get(key) ?? object,
        })),
      }
    },
    guide(target: ObjectRef) {
      const key = objectKey(target)
      const object = previous.find((item) => objectKey(item) === key)
      if (!player || !object) return undefined
      const body = player
      const goal = centre(object, object)
      const home = roomAt(goal)
      const room = home === roomAt(centre(body, position)) ? undefined : home
      if (
        guidance?.scene !== previous ||
        guidance.object !== object ||
        guidance.room !== room ||
        guidance.grid !== grid
      )
        guidance = {
          scene: previous,
          object,
          room,
          grid,
          field:
            grid &&
            routeField(
              grid,
              previous.filter((item) => item.solid).flatMap(solidParts),
              body,
              (area) =>
                room
                  ? roomAt(centre(area, area)) === room
                  : object.kind === 'elevator'
                    ? insideCabin(object, area)
                    : distanceBetween(area, object) <= interactionRadius &&
                      !wallBetween(grid!, centre(area, area), goal),
            ),
        }
      return {
        object,
        room,
        route: guidance.field
          ? traceRoute(guidance.field, position).map((step) =>
              centre(body, step),
            )
          : [],
      }
    },
    anchor(target: ObjectRef) {
      const visual = handles.get(objectKey(target))?.visual
      if (!visual) return undefined
      const point = visual.root.position.clone()
      point.y += visual.top
      if (behindWall(camera.position, point)) return undefined
      point.project(camera)
      if (
        Math.abs(point.x) > 1 ||
        Math.abs(point.y) > 1 ||
        Math.abs(point.z) > 1
      )
        return undefined
      const box = canvas.getBoundingClientRect()
      return {
        x: box.left + ((point.x + 1) * box.width) / 2,
        y: box.top + ((1 - point.y) * box.height) / 2,
      }
    },
    aboard(target: ObjectRef | undefined) {
      if (!player || !target) return undefined
      const { width, height } = player
      const lift = previous.find(
        (object) => objectKey(object) === objectKey(target),
      )
      return lift && insideCabin(lift, { ...position, width, height })
        ? lift
        : undefined
    },
    rideLift() {
      riding = true
      return reducedMotion.matches ? 600 : 2400
    },
    destroy() {
      if (destroyed) return
      destroyed = true
      renderer.setAnimationLoop(null)
      if (mouseLocked()) document.exitPointerLock()
      observer.disconnect()
      listeners.abort()
      shell?.dispose()
      ceiling?.dispose()
      key.shadow.dispose()
      scene.environment?.dispose()
      props.dispose()
      siren.destroy()
      hero.dispose()
      for (const body of staff.values()) body.dispose()
      characters.dispose()
      scene.clear()
      renderer.dispose()
    },
  }

  function behindWall(start: Vector3, end: Vector3) {
    if (grid)
      return wallBetween(
        grid,
        { x: start.x, y: start.z },
        { x: end.x, y: end.z },
      )
    const distance = start.distanceTo(end)
    ray.set(start, hit.copy(end).sub(start).normalize())
    return viewWalls.some(
      (wall) =>
        ray.intersectBox(wall, hit) && start.distanceTo(hit) < distance - 1,
    )
  }
}
