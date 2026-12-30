import {
  AdditiveBlending,
  AnimationMixer,
  Box3,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Float32BufferAttribute,
  DoubleSide,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  type Material,
  MeshStandardMaterial,
  type Object3D,
  PlaneGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three'
import type { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { SceneObject } from './world.ts'
import { tierMaterial } from './render-tier.ts'
import { mergeModel } from './merge-model.ts'
import type { ShellGrid } from './shell-grid.ts'
import { sightEdge } from './sight.ts'

const iron = 0x1c2630
const steel = 0x4c5f6f
const silver = 0x8aa0ad
const cyan = 0x50d9dc
const amber = 0xffa74d

const worldModels: Record<string, [string, number]> = {
  server: ['server-rack', 118],
  'server-rack': ['server-rack', 112],
  desktop: ['desktop-workstation', 72],
  'console-terminal': ['console-terminal', 74],
  'cooling-unit': ['cooling-unit', 58],
  'storage-tank': ['storage-tank', 120],
  generator: ['generator', 92],
  'reactor-core': ['reactor-core', 150],
  'power-distribution-unit': ['power-distribution-unit', 104],
  'supply-crate': ['supply-crate', 40],
  'wall-light-panel': ['wall-light-panel', 120],
  chair: ['command-chair', 40],
  'command-table': ['command-table', 60],
  'command-chair': ['command-chair', 40],
  'light-tube': ['light-tube', 140],
  'door-frame': ['door-frame', 150],
  'door-sliding': ['door-sliding', 130],
  'crew-locker': ['crew-locker', 110],
  'med-bed': ['med-bed', 60],
  'med-fridge': ['med-fridge', 100],
  'cryo-tube': ['cryo-tube', 140],
  'crew-bed': ['crew-bed', 50],
  'floor-grate': ['floor-grate', 4],
  'holo-door-arch': ['holo-door-arch', 150],
  'surveillance-camera': ['surveillance-camera', 98],
  alarm: ['alarm', 101],
  elevator: ['elevator', 128],
  default: ['supply-crate', 34],
}

const wallMounted = new Set(['surveillance-camera', 'alarm'])
const mountScale = 46
const mountDepth = 0.44
const movingParts: Record<string, string[]> = {
  'cooling-unit': ['FanHub', 'FanBladeA', 'FanBladeB'],
  'surveillance-camera': ['Body', 'Hood', 'Lens', 'StatusLight'],
  elevator: ['Left', 'Right'].flatMap((side) =>
    ['', 'Inset', 'Edge', 'Band'].map((name) => `Door${side}${name}`),
  ),
}
const lampParts: Record<string, string[]> = {
  'cooling-unit': ['StatusLight'],
  generator: ['StatusLight'],
  'power-distribution-unit': ['StatusLight'],
  'surveillance-camera': ['StatusLight'],
  alarm: ['StatusLight', 'Beacon'],
  elevator: [
    'CeilingLightL',
    'CeilingLightR',
    'CornerLightL',
    'CornerLightR',
    'StatusLight',
  ],
}
const lampGreen = 0x52e08a
const lampAmber = 0xffa74d
const lampRed = 0xff4d4d
const cabinLight = 0xeaf6ff
const doorTravel = 37.5
const floorDisplays = [
  { x: 0, y: 91, z: -51.2, width: 50, turn: 0 },
  { x: 0, y: 114, z: 50.3, width: 30, turn: Math.PI },
  { x: 50, y: 73, z: 49.6, width: 14, turn: Math.PI },
  { x: 0, y: 114, z: 63.6, width: 30, turn: 0 },
]
const lampOff = 0x2a1416

function lampFor(asset: string, part: string, state: Record<string, unknown>) {
  if (asset === 'alarm') {
    if (state.status === 'triggered') return [lampRed, 3]
    return part === 'Beacon' ? [lampOff, 0] : [lampGreen, 1]
  }
  if (asset === 'elevator') {
    if (part !== 'StatusLight') return [cabinLight, 1]
    return [state.doorState === 'open' ? cyan : amber, 1]
  }
  if (asset === 'generator') {
    if (state.state === 'fault') return [lampRed, 3]
    return state.state === 'running' ? [lampGreen, 1] : [lampAmber, 1]
  }
  const off = state.powerState === 'off'
  if (asset === 'surveillance-camera') return off ? [lampOff, 0] : [lampRed, 1]
  return off ? [lampRed, 1] : [lampGreen, 1]
}

const glowing = new Set([
  'med-bed',
  'light-tube',
  'desktop-workstation',
  'wall-light-panel',
  'console-terminal',
  'cryo-tube',
  'med-fridge',
])

type FixtureFinish = { color: number; emission?: number }
const paleCyan: FixtureFinish = { color: 0xb7f7ff, emission: 1.35 }
const equipmentFinishes = new Map<string, Record<string, FixtureFinish>>([
  [
    'server-rack',
    { cyan: paleCyan, white: paleCyan, trim: { color: 0x131b22 } },
  ],
  ['crew-bed', { maroon: { color: 0x64bdce, emission: 0.16 } }],
  ['med-bed', { mint: { color: 0x78cbd8, emission: 0.2 }, cyan: paleCyan }],
  [
    'cryo-tube',
    { mint: { color: 0x5dc9d9, emission: 0.27 }, screen: paleCyan },
  ],
  [
    'generator',
    { orange: { color: 0x82e4f3, emission: 0.95 }, white: paleCyan },
  ],
  ['reactor-core', { cyan: paleCyan }],
])

const heat = [
  [25, 0x4d9dff],
  [35, 0x52e08a],
  [45, 0xffa74d],
  [Infinity, 0xff4d4d],
] as const

export function createProps(loader: GLTFLoader) {
  const cube = new BoxGeometry()
  const plane = new PlaneGeometry()
  const displays = new Map<number, MeshBasicMaterial>()
  const cylinder = new CylinderGeometry(0.5, 0.5, 1, 12)
  const materials = new Map<string, MeshStandardMaterial>()
  const signals = new Set<MeshStandardMaterial>()
  const flashes = new Set<MeshStandardMaterial>()
  const sightMaterial = new MeshBasicMaterial({
    color: lampRed,
    transparent: true,
    opacity: 0.16,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  })
  const models = new Map<string, { gltf: GLTF; bounds: Box3; height: number }>()
  let disposed = false
  const root = new Group()
  const batches = new Map<
    string,
    {
      geometry: BufferGeometry
      material: Material
      matrices: Map<object, Matrix4[]>
      mesh?: InstancedMesh
      dirty: boolean
    }
  >()
  const dimmed = new Map<Material, Material>()
  function batch(owner: object, node: Mesh) {
    const material = node.material as Material
    const { elements: e } = node.matrixWorld
    const key = `${node.geometry.uuid}:${material.uuid}:${Math.floor(e[12] / 320)}:${Math.floor(e[14] / 320)}`
    let entry = batches.get(key)
    if (!entry) {
      entry = {
        geometry: node.geometry,
        material,
        matrices: new Map(),
        dirty: true,
      }
      batches.set(key, entry)
    }
    const list = entry.matrices.get(owner) ?? []
    list.push(node.matrixWorld.clone())
    entry.matrices.set(owner, list)
    entry.dirty = true
    return entry
  }
  function sync() {
    for (const entry of batches.values()) {
      if (!entry.dirty) continue
      entry.dirty = false
      entry.mesh?.removeFromParent()
      entry.mesh?.dispose()
      entry.mesh = undefined
      const all = [...entry.matrices.values()].flat()
      if (!all.length) continue
      const mesh = new InstancedMesh(entry.geometry, entry.material, all.length)
      mesh.castShadow = mesh.receiveShadow = true
      all.forEach((matrix, i) => mesh.setMatrixAt(i, matrix))
      mesh.computeBoundingSphere()
      entry.mesh = mesh
      root.add(mesh)
    }
  }
  function disposeGeometries(scene: GLTF['scene']) {
    scene.traverse((node) => {
      if (node instanceof Mesh) node.geometry.dispose()
    })
  }
  function disposeModel({ scene }: GLTF) {
    const geometries = new Set<BoxGeometry>()
    const materials = new Set<MeshStandardMaterial>()
    scene.traverse((node) => {
      if (node instanceof Mesh) {
        geometries.add(node.geometry)
        materials.add(node.material)
      }
    })
    for (const geometry of geometries) geometry.dispose()
    for (const material of materials) {
      material.map?.dispose()
      material.dispose()
    }
  }
  const ready = Promise.all(
    [...new Set(Object.values(worldModels).map(([asset]) => asset))].map(
      async (asset) => {
        const gltf = await loader
          .loadAsync(`${import.meta.env.BASE_URL}assets/world/${asset}.glb`)
          .catch(() => undefined)
        if (!gltf) return
        if (disposed) return disposeModel(gltf)
        const finishes = equipmentFinishes.get(asset)
        if (finishes || glowing.has(asset))
          gltf.scene.traverse((node) => {
            if (!(node instanceof Mesh)) return
            const materials = Array.isArray(node.material)
              ? node.material
              : [node.material]
            for (const material of materials) {
              if (!(material instanceof MeshStandardMaterial)) continue
              const finish = finishes?.[material.name]
              if (finish) {
                material.color.setHex(finish.color)
                if (finish.emission !== undefined) {
                  material.emissive.setHex(finish.color)
                  material.emissiveIntensity = finish.emission
                }
              } else if (
                glowing.has(asset) &&
                material.color.getHSL({ h: 0, s: 0, l: 0 }).l > 0.6
              ) {
                material.emissive.copy(material.color)
                material.emissiveIntensity = 0.9
              }
            }
          })
        if (!gltf.animations.length) {
          const names = new Set([
            ...(movingParts[asset] ?? []),
            ...(lampParts[asset] ?? []),
          ])
          const parts = gltf.scene.getObjectsByProperty('type', 'Mesh')
          const loose = parts.filter(({ name }) => names.has(name)) as Mesh[]
          for (const part of loose) {
            part.updateWorldMatrix(true, false)
            part.geometry = part.geometry.clone().applyMatrix4(part.matrixWorld)
            part.removeFromParent()
            part.position.set(0, 0, 0)
            part.quaternion.identity()
            part.scale.set(1, 1, 1)
            part.material = tierMaterial(part.material as Material)
          }
          const merged = mergeModel(gltf.scene)
          if (merged !== gltf.scene) {
            disposeGeometries(gltf.scene)
            gltf.scene = merged
          }
          const pivot = new Group()
          pivot.name = 'pivot'
          const hub = loose.find(({ name }) => name === 'FanHub')
          if (hub) new Box3().setFromObject(hub).getCenter(pivot.position)
          for (const part of loose) {
            if (!movingParts[asset]?.includes(part.name)) gltf.scene.add(part)
            else {
              part.position.copy(pivot.position).negate()
              pivot.add(part)
            }
          }
          if (pivot.children.length) gltf.scene.add(pivot)
        }
        models.set(asset, {
          gltf,
          height: 0,
          bounds: new Box3().setFromObject(gltf.scene),
        })
      },
    ),
  ).then(() => undefined)

  function paint(color: number, signal: number) {
    const key = `${color}:${signal}`
    let material = materials.get(key)
    if (!material) {
      material = tierMaterial(
        new MeshStandardMaterial({
          color,
          roughness: 0.68,
          emissive: signal ? color : 0,
          emissiveIntensity: 1,
        }),
      )
      materials.set(key, material)
      if (signal === 2) signals.add(material)
      if (signal === 3) flashes.add(material)
    }
    return material
  }

  function floorDisplay(floor: number) {
    let material = displays.get(floor)
    if (!material) {
      const canvas = document.createElement('canvas')
      canvas.width = 256
      canvas.height = 128
      const context = canvas.getContext('2d')!
      context.fillStyle = '#071018'
      context.fillRect(0, 0, 256, 128)
      context.fillStyle = '#5ef6ff'
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.font = '700 52px Rajdhani, sans-serif'
      context.fillText(`FLOOR ${floor}`, 128, 68)
      const map = new CanvasTexture(canvas)
      map.colorSpace = SRGBColorSpace
      material = new MeshBasicMaterial({ map, toneMapped: false })
      displays.set(floor, material)
    }
    return material
  }

  function block(
    parent: Group,
    color: number,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    round = false,
    signal = 0,
  ) {
    const mesh = new Mesh(round ? cylinder : cube, paint(color, signal))
    mesh.scale.set(width, height, depth)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }

  function build(object: SceneObject) {
    const root = new Group()
    let held: ReturnType<typeof batch>[] = []
    const body = new Group()
    root.add(body)
    const { width: w, height: d, attrs } = object
    const box = (
      color: number,
      x: number,
      y: number,
      z: number,
      width: number,
      height: number,
      depth: number,
      round = false,
      signal = 0,
    ) =>
      block(
        body,
        color,
        x * w,
        y,
        z * d,
        width * w,
        height,
        depth * d,
        round,
        signal,
      )
    let top = 32
    let doors: Object3D[] | undefined
    let limbs: Mesh[] | undefined
    let mixer: AnimationMixer | undefined
    let pivot: Object3D | undefined
    let sight: Mesh | undefined
    let sightGrid: ShellGrid | undefined
    const state = (attrs ?? {}) as Record<string, unknown>
    const spin =
      state.powerState === 'off' ? 0 : Number(state.fanRpm ?? 0) / 180
    const running = state.state === 'running'
    const key = object.assetKey ?? object.kind
    const entry =
      key === 'npc' || key === 'command-table'
        ? undefined
        : (worldModels[key] ?? worldModels.default)
    const loaded = entry && models.get(entry[0])
    const machine = loaded && { ...loaded, height: entry[1] }
    const mounted = Boolean(machine && wallMounted.has(key))
    if (machine) {
      const { gltf, bounds, height } = machine
      const model = gltf.scene.clone()
      const size = bounds.getSize(new Vector3())
      const center = bounds.getCenter(new Vector3())
      model.scale.set(w / size.x, height / size.y, d / size.z)
      model.position.set(
        -center.x * model.scale.x,
        -bounds.min.y * model.scale.y,
        -center.z * model.scale.z,
      )
      if (mounted) {
        const depth = Number(state.rotation ?? 0) % 180 ? w : d
        model.scale.setScalar(mountScale)
        model.position.set(0, 0, depth / 2 - mountDepth * mountScale)
      }
      body.add(model)
      if (gltf.animations.length) {
        mixer = new AnimationMixer(model)
        mixer.clipAction(gltf.animations[0]).play()
      }
      top = height
      const temperature = state.temperatureC ?? state.temperature_c
      const power = state.powerState ?? state.power_state
      if (power === 'off')
        model.traverse((node) => {
          if (node instanceof Mesh && node.material.emissive) {
            let off = dimmed.get(node.material)
            if (!off) {
              const copy = node.material.clone()
              copy.emissiveIntensity = 0
              off = copy as Material
              dimmed.set(node.material, off)
            }
            node.material = off
          }
        })
      else if (typeof temperature === 'number') {
        const color = heat.find(([limit]) => temperature < limit)![1]
        for (const side of [-1, 1])
          for (let y = 20; y < height - 8; y += 18)
            box(
              color,
              -0.3,
              y,
              side * 0.5,
              0.2,
              2.5,
              0.02,
              false,
              color === lampRed ? 3 : 2,
            )
      }
      for (const part of lampParts[key] ?? []) {
        const lamp = model.getObjectByName(part)
        const [color, signal] = lampFor(key, part, state)
        if (lamp instanceof Mesh) lamp.material = paint(color, signal)
      }
      pivot = model.getObjectByName('pivot')
      if (key === 'elevator') {
        doors = pivot?.children
        for (const { x, y, z, width, turn } of floorDisplays) {
          const display = new Mesh(
            plane,
            floorDisplay(Number(state.currentFloor)),
          )
          display.position.set(x * model.scale.x, y, z * model.scale.z)
          display.rotation.y = turn
          display.scale.set(width * model.scale.x, width / 2, 1)
          body.add(display)
        }
      }
      if (key === 'surveillance-camera' && pivot) {
        const { angle = 0, rotation = 0 } = state
        pivot.rotation.y = ((Number(rotation) - Number(angle)) * Math.PI) / 180
        if (power !== 'off') {
          sight = new Mesh(new BufferGeometry(), sightMaterial)
          sight.frustumCulled = false
          root.add(sight)
        }
      }
    } else
      switch (key) {
        case 'command-table': {
          top = 30
          box(0x3a1016, 0, 11, 0, 1, 22, 1)
          box(0x5a1a22, 0, 24, 0, 1.04, 4, 1.08)
          box(0xff3a4a, 0, 26.5, -0.3, 0.8, 1, 0.12, false, 1)
          break
        }
        case 'npc': {
          const uniforms = { violet: 0x766093, teal: 0x457e79, amber: 0x9d774c }
          const uniform =
            attrs && 'avatar' in attrs ? uniforms[attrs.avatar] : steel
          box(uniform, 0, 34, 0, 0.55, 19, 0.32)
          box(silver, 0, 50, 0, 0.39, 13, 0.31)
          box(iron, 0, 55, 0, 0.43, 6, 0.34)
          limbs = [-1, 1].map((side) =>
            box(iron, side * 0.14, 13, 0, 0.2, 26, 0.25),
          )
          for (const side of [-1, 1])
            box(uniform, side * 0.34, 34, 0, 0.14, 20, 0.26)
          top = 58
          break
        }
        default:
          top = 34
          if (!entry || entry === worldModels.default)
            box(steel, 0, 17, 0, 1, 34, 1)
      }
    const bounds = new Box3().setFromObject(body)
    if (!mounted) {
      body.scale.x = Math.min(
        1,
        w / (2 * Math.max(-bounds.min.x, bounds.max.x)),
      )
      body.scale.z = Math.min(
        1,
        d / (2 * Math.max(-bounds.min.z, bounds.max.z)),
      )
    }
    if (attrs && 'rotation' in attrs && attrs.rotation)
      body.rotation.y = (-attrs.rotation * Math.PI) / 180
    if (
      !doors &&
      !limbs &&
      !mixer &&
      !pivot &&
      !running &&
      !object.ctaKey &&
      key !== 'desktop' &&
      key !== 'console-terminal'
    ) {
      root.position.set(object.x + w / 2, 0.6, object.y + d / 2)
      root.updateMatrixWorld(true)
      root.traverse((node) => {
        if (node instanceof Mesh) held.push(batch(root, node))
      })
      body.clear()
    } else
      body.traverse((node) => {
        if (node instanceof Mesh) node.castShadow = node.receiveShadow = true
      })
    return {
      root,
      top,
      still: held.length > 0,
      release() {
        for (const entry of held) {
          entry.matrices.delete(root)
          entry.dirty = true
        }
        held = []
        sight?.geometry.dispose()
      },
      look(grid: ShellGrid | undefined) {
        if (!sight || !grid || grid === sightGrid) return
        sightGrid = grid
        const from = { x: object.x + w / 2, y: object.y + d / 2 }
        const edge = sightEdge(grid, from, Number(state.angle ?? 0))
        const points = edge
          .slice(1)
          .flatMap((point, index) => [from, edge[index], point])
          .flatMap(({ x, y }) => [x - from.x, 7, y - from.y])
        sight.geometry.setAttribute(
          'position',
          new Float32BufferAttribute(points, 3),
        )
      },
      animate(
        time: number,
        dt: number,
        open: number,
        walking: boolean,
        facing: number,
      ) {
        mixer?.update(dt)
        if (pivot && spin) pivot.rotation.z += spin * dt
        if (running) body.position.y = Math.abs(Math.sin(time * 40)) * 0.5
        doors?.forEach((door) => {
          const side = door.name.startsWith('DoorLeft') ? -1 : 1
          door.position.x = side * doorTravel * open
        })
        if (limbs) {
          root.rotation.y = facing
          limbs.forEach((leg, index) => {
            leg.rotation.x = walking
              ? Math.sin(time * 9 + index * Math.PI) * 0.5
              : 0
          })
        }
      },
    }
  }

  return {
    ready,
    root,
    sync,
    build,
    pulse(time: number) {
      for (const signal of signals)
        signal.emissiveIntensity = 0.9 + 0.45 * Math.sin(time * 3)
      for (const flash of flashes)
        flash.emissiveIntensity = Math.sin(time * 8) >= 0 ? 1.8 : 0.1
    },
    dispose() {
      disposed = true
      for (const entry of batches.values()) entry.mesh?.dispose()
      batches.clear()
      root.clear()
      for (const material of dimmed.values()) material.dispose()
      for (const { gltf } of models.values()) disposeModel(gltf)
      models.clear()
      cube.dispose()
      cylinder.dispose()
      plane.dispose()
      for (const material of displays.values()) {
        material.map?.dispose()
        material.dispose()
      }
      sightMaterial.dispose()
      for (const material of materials.values()) material.dispose()
    },
  }
}
