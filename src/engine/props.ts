import {
  AnimationMixer,
  Box3,
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Vector3,
} from 'three'
import type { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { SceneObject } from './world.ts'

const iron = 0x1c2630
const steel = 0x4c5f6f
const silver = 0x8aa0ad
const glass = 0x15342f
const cyan = 0x50d9dc
const amber = 0xffa74d
const red = 0xda5559
const canvas = 0x5b3e48

const worldModels: Record<string, [string, number]> = {
  server: ['server-rack', 112],
  'server-rack': ['server-rack', 112],
  terminal: ['console-terminal', 70],
  kiosk: ['console-terminal', 70],
  desktop: ['desktop-workstation', 72],
  reactor: ['reactor-core', 150],
  battery: ['generator', 75],
  lockers: ['crew-locker', 82],
  vending: ['med-fridge', 82],
  cooler: ['med-fridge', 82],
  bunk: ['crew-bed', 40],
  'med-pod': ['med-bed', 52],
  chair: ['command-chair', 40],
  stool: ['command-chair', 34],
  'meeting-table': ['command-table', 42],
  'coffee-table': ['command-table', 24],
  'air-handler': ['cooling-unit', 95],
  'coolant-pump': ['storage-tank', 67],
  'scanner-gantry': ['cryo-tube', 96],
  barrier: ['power-distribution-unit', 60],
  crate: ['supply-crate', 34],
  default: ['supply-crate', 34],
}

const heat = [
  [30, 0x4d9dff],
  [45, 0x52e08a],
  [70, 0xffa74d],
  [Infinity, 0xff4d4d],
] as const

export function createProps(loader: GLTFLoader) {
  const cube = new BoxGeometry()
  const cylinder = new CylinderGeometry(0.5, 0.5, 1, 12)
  const materials = new Map<string, MeshStandardMaterial>()
  const signals = new Set<MeshStandardMaterial>()
  const models = new Map<string, { gltf: GLTF; bounds: Box3; height: number }>()
  let disposed = false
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
        models.set(asset, {
          gltf,
          height: 0,
          bounds: new Box3().setFromObject(gltf.scene),
        })
      },
    ),
  ).then(() => undefined)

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
    const key = `${color}:${signal}`
    let material = materials.get(key)
    if (!material) {
      material = new MeshStandardMaterial({
        color,
        roughness: 0.68,
        emissive: signal ? color : 0,
        emissiveIntensity: 1,
      })
      materials.set(key, material)
      if (signal === 2) signals.add(material)
    }
    const mesh = new Mesh(round ? cylinder : cube, material)
    mesh.scale.set(width, height, depth)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }

  function build(object: SceneObject) {
    const root = new Group()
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
    let doors: Mesh[] | undefined
    let limbs: Mesh[] | undefined
    let rotor: Mesh | undefined
    let mixer: AnimationMixer | undefined
    const key = object.assetKey ?? object.kind
    const entry =
      key === 'elevator' || key === 'npc' || key === 'plant'
        ? undefined
        : (worldModels[key] ?? worldModels.default)
    const loaded = entry && models.get(entry[0])
    const machine = loaded && { ...loaded, height: entry[1] }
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
      body.add(model)
      if (gltf.animations.length) {
        mixer = new AnimationMixer(model)
        mixer.clipAction(gltf.animations[0]).play()
      }
      top = height
      const state = (attrs ?? {}) as Record<string, unknown>
      const temperature = state.temperatureC ?? state.temperature_c
      const power = state.powerState ?? state.power_state
      if (power === 'off')
        model.traverse((node) => {
          if (node instanceof Mesh && node.material.emissive) {
            node.material = node.material.clone()
            node.material.emissiveIntensity = 0
          }
        })
      else if (typeof temperature === 'number') {
        const color = heat.find(([limit]) => temperature < limit)![1]
        for (const side of [-1, 1])
          for (let y = 20; y < height - 8; y += 18)
            box(color, -0.3, y, side * 0.5, 0.2, 2.5, 0.02, false, 2)
      }
    } else
      switch (key) {
        case 'desktop':
        case 'server':
        case 'terminal':
        case 'kiosk': {
          top = 70
          box(iron, 0, 20, -0.1, 0.72, 40, 0.58)
          box(steel, 0, 42, 0, 1, 6, 0.94)
          box(steel, 0, 51, -0.25, 0.72, 14, 0.08)
          for (const x of [-0.27, 0, 0.27]) {
            box(iron, x, 60, -0.23, 0.24, 21, 0.13)
            box(glass, x, 60, -0.155, 0.21, 17, 0.02)
            box(cyan, x, 65, -0.142, 0.16, 2, 0.01, false, x ? 1 : 2)
            box(cyan, x - 0.025, 59, -0.142, 0.11, 1, 0.01, false, 1)
            box(steel, x, 60, -0.302, 0.19, 17, 0.018)
            box(cyan, x, 60, -0.314, 0.12, 3, 0.012, false, 2)
          }
          box(silver, 0, 46, 0.18, 0.46, 2, 0.22)
          break
        }
        case 'server-rack':
          top = 112
          box(iron, 0, 56, 0, 1, 112, 1)
          for (const side of [-1, 1]) {
            for (let y = 14; y < 112; y += 16) {
              box(steel, 0, y, side * 0.485, 0.84, 12, 0.04)
              box(
                y % 3 ? cyan : amber,
                -0.23,
                y,
                side * 0.51,
                0.17,
                2.3,
                0.025,
                false,
                y % 3 ? 1 : 2,
              )
              box(iron, 0.18, y, side * 0.51, 0.29, 3, 0.02)
            }
          }
          break
        case 'elevator':
          top = 137
          box(steel, 0, 68, -0.45, 1, 136, 0.1)
          box(steel, 0, 132, 0, 1, 10, 1)
          box(steel, 0, 3, 0, 1, 6, 1)
          for (const side of [-1, 1]) {
            box(iron, side * 0.45, 65, 0, 0.1, 130, 1)
            box(cyan, side * 0.45, 65, 0.505, 0.045, 89, 0.03, false, 1)
          }
          box(
            attrs && 'doorState' in attrs && attrs.doorState === 'open'
              ? cyan
              : amber,
            0,
            132,
            0.51,
            0.24,
            4,
            0.04,
            false,
            1,
          )
          doors = [-1, 1].map((side) =>
            box(0x596a7a, side * 0.199, 66, 0.44, 0.396, 119, 0.1),
          )
          break
        case 'reactor':
        case 'battery':
          top = object.assetKey === 'reactor' ? 150 : 75
          box(iron, 0, 9, 0, 1, 18, 1, true)
          box(glass, 0, top / 2, 0, 0.8, top - 20, 0.8, true)
          box(amber, 0, top * 0.48, 0, 0.82, 7, 0.82, true, 2)
          box(steel, 0, top - 10, 0, 0.92, 20, 0.92, true)
          const sweep = Math.min(w, d)
          rotor = block(
            body,
            cyan,
            0,
            top + 2,
            0,
            sweep * 0.69,
            4,
            sweep * 0.12,
            false,
            1,
          )
          for (const x of [-0.29, 0.29])
            for (const z of [-0.29, 0.29])
              box(silver, x, top / 2, z, 0.08, top - 10, 0.08)
          break
        case 'med-pod':
          top = 52
          box(steel, 0, 18, 0, 0.96, 36, 0.96)
          box(glass, 0, 40, 0, 0.8, 18, 0.75)
          for (const x of [-0.44, 0.44])
            box(cyan, x, 37, 0, 0.06, 3, 0.75, false, 2)
          box(silver, 0, 47, -0.38, 0.78, 10, 0.18)
          box(amber, 0, 50, 0.39, 0.22, 3, 0.13, false, 1)
          break
        case 'bunk':
          for (const y of [32, 67]) {
            box(steel, 0, y - 5, 0, 0.94, 5, 0.96)
            box(canvas, 0, y, 0, 0.88, 8, 0.91)
            box(silver, 0, y + 5, -0.32, 0.7, 4, 0.18)
          }
          for (const x of [-0.44, 0.44])
            for (const z of [-0.44, 0.44]) box(steel, x, 38, z, 0.1, 76, 0.08)
          top = 76
          break
        case 'meeting-table':
        case 'coffee-table': {
          top = object.assetKey === 'meeting-table' ? 42 : 22
          box(iron, 0, top / 2, 0, 0.54, top, 0.56)
          box(
            object.assetKey === 'meeting-table' ? 0x873f45 : steel,
            0,
            top,
            0,
            1,
            6,
            1,
            true,
          )
          box(cyan, 0, top + 4, 0, 0.35, 2, 0.32, true, 1)
          break
        }
        case 'sofa':
        case 'chair':
        case 'stool':
        case 'bench':
          box(iron, 0, 8, 0, 0.8, 16, 0.8)
          box(canvas, 0, 18, 0, 1, 9, 1)
          if (object.assetKey === 'chair' || object.assetKey === 'sofa')
            box(canvas, 0, 31, -0.37, 1, 21, 0.24)
          top = 40
          break
        case 'plant':
          box(steel, 0, 11, 0, 0.82, 22, 0.82, true)
          for (const x of [-0.2, 0, 0.2])
            box(0x52795f, x, 31, x, 0.3, 31, 0.35, true).rotation.z = -x * 2
          top = 47
          break
        case 'board':
        case 'sign':
          box(steel, 0, 27, 0, 0.14, 54, 0.26)
          box(iron, 0, 51, 0, 1, 26, 0.38)
          box(amber, 0, 56, 0.21, 0.77, 2, 0.06, false, 1)
          box(silver, -0.13, 48, 0.21, 0.51, 3, 0.06)
          top = 64
          break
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
        case 'lockers':
        case 'vending':
        case 'cooler':
          top = 82
          box(iron, 0, 41, 0, 1, 82, 1)
          for (const x of [-0.24, 0.24]) {
            box(steel, x, 44, 0.48, 0.44, 70, 0.05)
            box(amber, x, 58, 0.52, 0.22, 3, 0.04, false, 1)
            box(silver, x + 0.13, 40, 0.52, 0.05, 9, 0.04)
          }
          break
        default:
          box(steel, 0, 16, 0, 1, 32, 1)
          box(iron, 0, 27, 0, 1, 6, 1.01)
          for (const x of [-0.32, 0, 0.32])
            box(amber, x, 25, 0.51, 0.14, 4, 0.02)
      }
    const bounds = new Box3().setFromObject(body)
    body.scale.x = Math.min(1, w / (2 * Math.max(-bounds.min.x, bounds.max.x)))
    body.scale.z = Math.min(1, d / (2 * Math.max(-bounds.min.z, bounds.max.z)))
    return {
      root,
      top,
      animate(
        time: number,
        dt: number,
        open: number,
        walking: boolean,
        facing: number,
      ) {
        mixer?.update(dt)
        if (rotor) rotor.rotation.y = time
        doors?.forEach((door, index) => {
          door.position.x = (index ? 1 : -1) * w * (0.199 + 0.197 * open)
          door.scale.x = w * (0.396 - 0.36 * open)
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
    build,
    pulse(time: number) {
      for (const signal of signals)
        signal.emissiveIntensity = 0.9 + 0.45 * Math.sin(time * 3)
    },
    dispose() {
      disposed = true
      for (const { gltf } of models.values()) disposeModel(gltf)
      models.clear()
      cube.dispose()
      cylinder.dispose()
      for (const material of materials.values()) material.dispose()
    },
  }
}
