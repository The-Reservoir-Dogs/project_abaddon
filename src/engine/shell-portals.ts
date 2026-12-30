import {
  BoxGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  DoubleSide,
  Raycaster,
  Vector3,
} from 'three'
import type { ShellDoor } from './floor-plan.ts'
import { tierMaterial } from './render-tier.ts'

const openingHeight = 122
const thresholdHeight = 9

// The source mesh has a roof spanning one whole bay at wall-cap height.
// Keep the narrow wall coping and the separate, downward-facing game ceiling.
export function removeGroundFloorSlab(shell: Object3D) {
  shell.traverse((node) => {
    if (!(node instanceof Mesh) || node.material.name !== 'capIn') return
    const geometry = node.geometry as BufferGeometry
    const indices = geometry.index
    if (!indices) return
    const points = geometry.getAttribute('position')
    const keep: number[] = []
    for (let i = 0; i < indices.count; i += 3) {
      const triangle = [
        indices.getX(i),
        indices.getX(i + 1),
        indices.getX(i + 2),
      ]
      const slab =
        triangle.every((j) => {
          const x = points.getX(j)
          const z = points.getZ(j)
          return (
            Math.abs(points.getY(j) - 122.5) < 0.25 &&
            x >= 490.5 &&
            x <= 635 &&
            z >= 339 &&
            z <= 483
          )
        }) &&
        Math.max(...triangle.map((j) => points.getX(j))) -
          Math.min(...triangle.map((j) => points.getX(j))) >
          140 &&
        Math.max(...triangle.map((j) => points.getZ(j))) -
          Math.min(...triangle.map((j) => points.getZ(j))) >
          68
      if (!slab) keep.push(...triangle)
    }
    if (keep.length !== indices.count) geometry.setIndex(keep)
  })
}

export function removeSealedArch(shell: Object3D) {
  shell.traverse((node) => {
    if (!(node instanceof Mesh) || !/^(wallIn|capIn)$/.test(node.material.name))
      return
    const geometry = node.geometry as BufferGeometry
    const indices = geometry.index
    if (!indices) return
    const points = geometry.getAttribute('position')
    const keep: number[] = []
    for (let i = 0; i < indices.count; i += 3) {
      const triangle = [
        indices.getX(i),
        indices.getX(i + 1),
        indices.getX(i + 2),
      ]
      const arch =
        triangle.every((j) => {
          const x = points.getX(j)
          const z = points.getZ(j)
          return x >= 178 && x <= 352 && z >= 314 && z <= 356
        }) && triangle.some((j) => points.getZ(j) < 322 || points.getZ(j) > 340)
      if (!arch) keep.push(...triangle)
    }
    if (keep.length !== indices.count) geometry.setIndex(keep)
  })
}

type Vertex = number[]
type Plane = { axis: number; edge: number; sign: number }

function split(polygon: Vertex[], { axis, edge, sign }: Plane) {
  const inside: Vertex[] = []
  const outside: Vertex[] = []
  for (const [index, a] of polygon.entries()) {
    const b = polygon[(index + 1) % polygon.length]
    const da = (a[axis] - edge) * sign
    const db = (b[axis] - edge) * sign
    ;(da >= 0 ? inside : outside).push(a)
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
      const t = da / (da - db)
      const point = a.map((value, i) => value + (b[i] - value) * t)
      inside.push(point)
      outside.push(point)
    } else if (da === 0) outside.push(a)
  }
  return { inside, outside }
}

function cut(polygon: Vertex[], planes: readonly Plane[]) {
  const outside: Vertex[][] = []
  for (const plane of planes) {
    const { inside, outside: slice } = split(polygon, plane)
    if (slice.length >= 3) outside.push(slice)
    polygon = inside
    if (polygon.length < 3) break
  }
  return outside
}

function opening({ x, y, width, height }: ShellDoor) {
  const min = [x, thresholdHeight, y]
  const max = [x + width, openingHeight, y + height]
  const planes = min.flatMap((edge, axis) => [
    { axis, edge, sign: 1 },
    { axis, edge: max[axis], sign: -1 },
  ])
  return { min, max, planes }
}

export function cutShellGeometry(
  mesh: Mesh,
  doors: readonly ShellDoor[],
): BufferGeometry | undefined {
  const source = mesh.geometry as BufferGeometry
  const position = source.getAttribute('position')
  const normal = source.getAttribute('normal')
  if (!position || !normal || source.groups.length) return
  const index = source.index
  const count = index?.count ?? position.count
  const openings = doors.map(opening)
  const vertices: number[] = []
  const normals: number[] = []
  let changed = false
  for (let i = 0; i < count; i += 3) {
    const triangle = [i, i + 1, i + 2].map((offset) => {
      const n = index ? index.getX(offset) : offset
      return [
        position.getX(n),
        position.getY(n),
        position.getZ(n),
        normal.getX(n),
        normal.getY(n),
        normal.getZ(n),
      ]
    })
    let polygons = [triangle]
    for (const { min, max, planes } of openings) {
      if (
        min.some(
          (lo, axis) =>
            triangle.every((v) => v[axis] <= lo) ||
            triangle.every((v) => v[axis] >= max[axis]),
        )
      )
        continue
      polygons = polygons.flatMap((polygon) => cut(polygon, planes))
      changed = true
      if (!polygons.length) break
    }
    for (const polygon of polygons)
      for (let j = 2; j < polygon.length; j++)
        for (const point of [polygon[0], polygon[j - 1], polygon[j]]) {
          vertices.push(point[0], point[1], point[2])
          const length = Math.hypot(point[3], point[4], point[5]) || 1
          normals.push(point[3] / length, point[4] / length, point[5] / length)
        }
  }
  if (!changed) return
  const result = new BufferGeometry()
  result.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  result.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  return result
}

function wallBand(meshes: Mesh[], door: ShellDoor) {
  const horizontal = door.axis === 'x'
  const start = horizontal ? door.y : door.x
  const depth = horizontal ? door.height : door.width
  const across = horizontal ? door.x : door.y
  const span = horizontal ? door.width : door.height
  const ray = new Raycaster()
  let low = Infinity
  let high = -Infinity
  for (const along of [across - 6, across + span + 6])
    for (const [from, sign] of [
      [start - 8, 1],
      [start + depth + 8, -1],
    ]) {
      ray.set(
        new Vector3(horizontal ? along : from, 70, horizontal ? from : along),
        new Vector3(horizontal ? 0 : sign, 0, horizontal ? sign : 0),
      )
      ray.far = depth + 16
      const hit = ray.intersectObjects(meshes)[0]
      if (!hit) continue
      const at = from + sign * hit.distance
      low = Math.min(low, at)
      high = Math.max(high, at)
    }
  if (high - low < 4) return { centre: start + depth / 2, depth: 20 }
  return { centre: (low + high) / 2, depth: high - low + 4 }
}

export function openShellPortals(shell: Object3D, doors: readonly ShellDoor[]) {
  shell.updateMatrixWorld(true)
  const walls: Mesh[] = []
  shell.traverse((node) => {
    if (node instanceof Mesh && /wall/i.test(node.material.name)) {
      node.material.side = DoubleSide
      walls.push(node)
    }
  })
  const bands = new Map(doors.map((door) => [door, wallBand(walls, door)]))
  const replaced = new Set<BufferGeometry>()
  shell.traverse((node) => {
    if (!(node instanceof Mesh)) return
    const geometry = cutShellGeometry(node, doors)
    if (!geometry) return
    replaced.add(node.geometry)
    node.geometry = geometry
  })
  shell.traverse((node) => {
    if (node instanceof Mesh) replaced.delete(node.geometry)
  })
  for (const geometry of replaced) geometry.dispose()

  const frames = new Group()
  frames.name = 'Open passage frames'
  const box = new BoxGeometry()
  const frame = tierMaterial(
    new MeshStandardMaterial({
      color: 0x192430,
      metalness: 0.45,
      roughness: 0.54,
    }),
  )
  const trim = new MeshBasicMaterial({ color: 0xa6e9f3 })
  for (const door of doors) {
    if (door.frame === false) continue
    const horizontal = door.axis === 'x'
    const span = horizontal ? door.width : door.height
    const { centre, depth } = bands.get(door)!
    const group = new Group()
    group.position.set(
      horizontal ? door.x + door.width / 2 : centre,
      0,
      horizontal ? centre : door.y + door.height / 2,
    )
    if (!horizontal) group.rotation.y = Math.PI / 2
    frames.add(group)
    const add = (
      material: typeof frame | typeof trim,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
    ) => {
      const mesh = new Mesh(box, material)
      mesh.position.set(x, y, z)
      mesh.scale.set(w, h, d)
      group.add(mesh)
    }
    for (const sign of [-1, 1]) {
      add(
        frame,
        sign * (span / 2 + 3),
        openingHeight / 2,
        0,
        6,
        openingHeight,
        depth + 2,
      )
      for (const side of [-1, 1])
        add(
          trim,
          sign * (span / 2 + 2),
          openingHeight * 0.52,
          side * (depth / 2 + 1.1),
          2.5,
          openingHeight * 0.86,
          1.5,
        )
    }
    add(frame, 0, openingHeight + 4, 0, span + 12, 8, depth + 2)
    for (const side of [-1, 1])
      add(trim, 0, openingHeight + 2, side * (depth / 2 + 1.1), span, 2.5, 1.5)
  }
  shell.add(frames)
  return [box, frame, trim]
}
