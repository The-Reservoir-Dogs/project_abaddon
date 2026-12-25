import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import {
  BoxGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Box3,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three'
import { softwareRenderer, tierMaterial } from './render-tier.ts'
import { mergeModel } from './merge-model.ts'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { ceilingHeight, wallSections, type FloorPlan } from './floor-plan.ts'

function chunks(matrices: Matrix4[]) {
  const groups = new Map<string, Matrix4[]>()
  for (const matrix of matrices) {
    const { elements: e } = matrix
    const key = `${Math.floor(e[12] / 320)}:${Math.floor(e[14] / 320)}`
    const group = groups.get(key) ?? []
    group.push(matrix)
    groups.set(key, group)
  }
  return [...groups.values()]
}

const cheap = new Set(['floor', 'hex', 'grate', 'tray', 'pipe', 'light'])

export function createFloorShell(plan: FloorPlan) {
  const root = new Group()
  const cube = new BoxGeometry()
  const batches = new Map<string, Matrix4[]>()
  const placements = {
    floor: [] as Matrix4[],
    hex: [] as Matrix4[],
    grate: [] as Matrix4[],
    wall: [] as Matrix4[],
    inner: [] as Matrix4[],
    window: [] as Matrix4[],
    wallLight: [] as Matrix4[],
    pillar: [] as Matrix4[],
    light: [] as Matrix4[],
    tray: [] as Matrix4[],
    pipe: [] as Matrix4[],
    camera: [] as Matrix4[],
    alarm: [] as Matrix4[],
    arch: [] as Matrix4[],
  }
  const place = (
    group: keyof typeof placements,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle = 0,
  ) =>
    placements[group].push(
      new Matrix4()
        .makeTranslation(x, y, z)
        .multiply(new Matrix4().makeRotationY(angle))
        .multiply(new Matrix4().makeScale(w, h, d)),
    )
  const xs = plan.rooms.map((room) => room.x)
  const minX = Math.min(...xs)
  const maxX = Math.max(...plan.rooms.map((room) => room.x + room.width))
  const minY = Math.min(...plan.rooms.map((room) => room.y))
  const maxY = Math.max(...plan.rooms.map((room) => room.y + room.height))
  const glassRooms = plan.rooms.filter((room) =>
    /generator|cooling/i.test(room.label),
  )
  let disposed = false
  const extra: InstancedMesh[] = []
  const owned: (BufferGeometry | Material)[] = []
  let tag = ''
  const box = (
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) => {
    if (w <= 0 || d <= 0) return
    const key = `${color}:${tag}`
    const batch = batches.get(key) ?? []
    batch.push(new Matrix4().makeScale(w, h, d).setPosition(x, y, z))
    batches.set(key, batch)
  }

  for (const { x, y: z, width, height: depth, color, label } of plan.rooms) {
    box(0x181e25, x + width / 2, -5, z + depth / 2, width, 10, depth)
    const surface: keyof typeof placements =
      /aisle|core|operations|spine/i.test(label)
        ? 'grate'
        : /cool|chiller/i.test(label)
          ? 'hex'
          : 'floor'
    for (let dx = 0; dx < width; dx += 64) {
      for (let dz = 0; dz < depth; dz += 64) {
        const w = Math.min(64, width - dx)
        const d = Math.min(64, depth - dz)
        const cx = x + dx + w / 2
        const cz = z + dz + d / 2
        tag = 'floor'
        box(color, cx, -1, cz, w - 2, 3, d - 2)
        tag = ''
        place(surface, cx, -2.5, cz, w, 3, d)
      }
    }
    for (let dz = 96; dz < depth - 48; dz += 192)
      for (let dx = 96; dx < width - 48; dx += 192)
        place('light', x + dx, ceilingHeight - 8, z + dz, 96, 8, 24)
    for (let dx = 64; dx < width - 64; dx += 128) {
      place('tray', x + dx + 64, ceilingHeight - 34, z + 40, 128, 14, 18)
      place(
        'pipe',
        x + dx + 64,
        ceilingHeight - 54,
        z + depth - 30,
        128,
        16,
        10,
      )
    }
    for (let dz = 64; dz < depth - 64; dz += 128)
      place(
        'tray',
        x + 40,
        ceilingHeight - 34,
        z + dz + 64,
        128,
        14,
        18,
        Math.PI / 2,
      )
    place('camera', x + 20, ceilingHeight - 40, z + 20, 10, 40, 22, Math.PI / 4)
    place(
      'camera',
      x + width - 20,
      ceilingHeight - 40,
      z + depth - 20,
      10,
      40,
      22,
      (-3 * Math.PI) / 4,
    )
    place('alarm', x + width - 24, ceilingHeight - 30, z + 12, 18, 28, 10)
  }

  for (const section of wallSections(plan)) {
    const { x, y: z, width: w, height: d, axis } = section
    const cx = x + w / 2
    const cz = z + d / 2
    const horizontal = axis === 'x'
    const angle = horizontal ? 0 : Math.PI / 2
    if (section.portal) {
      place(
        'arch',
        cx,
        0,
        cz,
        horizontal ? w + 24 : d + 24,
        ceilingHeight - 20,
        (horizontal ? d : w) + 8,
        angle,
      )
      continue
    }
    tag = 'wall'
    box(0x26313d, cx, ceilingHeight / 2, cz, w, ceilingHeight, d)
    tag = ''
    const run = horizontal ? w : d
    const thick = horizontal ? d : w
    const outer = horizontal
      ? cz <= minY + 8 || cz >= maxY - 8
      : cx <= minX + 8 || cx >= maxX - 8
    const glazed = glassRooms.some((room) =>
      horizontal
        ? Math.abs(cz - room.y) < 9 || Math.abs(cz - room.y - room.height) < 9
        : Math.abs(cx - room.x) < 9 || Math.abs(cx - room.x - room.width) < 9,
    )
    const count = Math.max(1, Math.round(run / 96))
    const step = run / count
    for (let i = 0; i < count; i++) {
      const along = -run / 2 + step * (i + 0.5)
      const group: keyof typeof placements = outer
        ? i % 3 === 1
          ? 'wallLight'
          : 'wall'
        : glazed && i % 2 === 0
          ? 'window'
          : i % 4 === 2
            ? 'wallLight'
            : 'inner'
      place(
        group,
        horizontal ? cx + along : cx,
        0,
        horizontal ? cz : cz + along,
        step,
        ceilingHeight,
        thick + (group === 'wall' ? 6 : 2),
        angle,
      )
    }
    for (let i = 0; i <= count; i++) {
      const along = -run / 2 + step * i
      place(
        'pillar',
        horizontal ? cx + along : cx,
        0,
        horizontal ? cz : cz + along,
        thick + 6,
        ceilingHeight,
        thick + 6,
        angle,
      )
    }
  }

  const meshes = Array.from(batches, ([key, matrices]) => {
    const [code, group] = key.split(':')
    const color = Number(code)
    const lit =
      color === 0x72dce7 ||
      color === 0xffd27a ||
      plan.rooms.some((room) => room.accent === color)
    const material = tierMaterial(
      new MeshStandardMaterial({
        color,
        roughness: 0.82,
        emissive: lit ? color : 0,
        emissiveIntensity: 0.75,
      }),
    )
    owned.push(material)
    return chunks(matrices).map((chunk) => {
      const mesh = new InstancedMesh(cube, material, chunk.length)
      chunk.forEach((matrix, i) => mesh.setMatrixAt(i, matrix))
      mesh.computeBoundingSphere()
      mesh.name = group
      root.add(mesh)
      return mesh
    })
  }).flat()
  const assets = {
    floor: 'floor-tile',
    hex: 'floor-hex',
    grate: 'floor-grate',
    wall: 'wall-outer',
    inner: 'wall-inner',
    window: 'window-frame',
    wallLight: 'wall-light-panel',
    pillar: 'wall-pillar',
    light: 'ceiling-light-panel',
    tray: 'cable-tray',
    pipe: 'pipe-run',
    camera: 'surveillance-camera',
    alarm: 'alarm',
    arch: 'holo-door-arch',
  } as const
  const pending = {
    floor: ['floor', 'grate', 'hex'].filter(
      (group) => placements[group as keyof typeof placements].length,
    ).length,
    wall: ['wall', 'inner'].filter(
      (group) => placements[group as keyof typeof placements].length,
    ).length,
  }
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  for (const [group, asset] of Object.entries(assets) as [
    keyof typeof assets,
    string,
  ][]) {
    const targets = placements[group]
    if (!targets.length) continue
    if (softwareRenderer && cheap.has(group)) continue
    loader
      .loadAsync(`${import.meta.env.BASE_URL}assets/world/${asset}.glb`)
      .then((gltf) => {
        if (disposed) return
        const scene = mergeModel(gltf.scene)
        if (scene !== gltf.scene)
          gltf.scene.traverse((node: Object3D) => {
            if (node instanceof Mesh) node.geometry.dispose()
          })
        scene.updateMatrixWorld(true)
        const bounds = new Box3().setFromObject(scene)
        const size = bounds.getSize(new Vector3())
        const center = bounds.getCenter(new Vector3())
        const fit = new Matrix4()
          .makeScale(1 / (size.x || 1), 1 / (size.y || 1), 1 / (size.z || 1))
          .multiply(
            new Matrix4().makeTranslation(-center.x, -bounds.min.y, -center.z),
          )
        scene.traverse((node: Object3D) => {
          if (!(node instanceof Mesh)) return
          const base = fit.clone().multiply(node.matrixWorld)
          owned.push(node.geometry, node.material)
          for (const chunk of chunks(targets)) {
            const mesh = new InstancedMesh(
              node.geometry,
              node.material,
              chunk.length,
            )
            chunk.forEach((matrix, i) =>
              mesh.setMatrixAt(i, matrix.clone().multiply(base)),
            )
            mesh.computeBoundingSphere()
            extra.push(mesh)
            root.add(mesh)
          }
        })
        const hides =
          group === 'floor' || group === 'grate' || group === 'hex'
            ? 'floor'
            : group === 'wall' || group === 'inner'
              ? 'wall'
              : ''
        if (hides && !--pending[hides])
          for (const mesh of meshes)
            if (mesh.name === hides) mesh.visible = false
      })
      .catch(() => undefined)
  }
  return {
    root,
    dispose() {
      disposed = true
      for (const mesh of extra) mesh.dispose()
      for (const item of owned) item.dispose()
      for (const mesh of meshes) mesh.dispose()
      cube.dispose()
    },
  }
}
