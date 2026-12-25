import type { FloorPlan, Footprint } from './floor-plan.ts'

export const cellSize = 8
export const wallHeight = 40
const furnitureTop = 14
const floorTop = 6

export type ShellGrid = {
  columns: number
  rows: number
  originX: number
  originZ: number
  solid: Uint8Array
  floor: Uint8Array
}

const wall = 1
const furniture = 2

export function rasteriseShell(
  positions: ArrayLike<number>,
  originX = 0,
  originZ = 0,
): ShellGrid {
  let maxX = 0
  let maxZ = 0
  for (let index = 0; index < positions.length; index += 3) {
    maxX = Math.max(maxX, positions[index])
    maxZ = Math.max(maxZ, positions[index + 2])
  }
  const columns = Math.ceil(maxX / cellSize) + 1
  const rows = Math.ceil(maxZ / cellSize) + 1
  const solid = new Uint8Array(columns * rows)
  const floor = new Uint8Array(columns * rows)
  const low = new Float32Array(columns * rows).fill(Infinity)
  const high = new Float32Array(columns * rows).fill(-Infinity)
  const mark = (x: number, z: number, value: number) => {
    const column = Math.floor(x / cellSize)
    const row = Math.floor(z / cellSize)
    if (column < 0 || row < 0 || column >= columns || row >= rows) return
    solid[row * columns + column] |= value
  }
  for (let index = 0; index < positions.length; index += 9) {
    const xs = [positions[index], positions[index + 3], positions[index + 6]]
    const ys = [
      positions[index + 1],
      positions[index + 4],
      positions[index + 7],
    ]
    const zs = [
      positions[index + 2],
      positions[index + 5],
      positions[index + 8],
    ]
    const bottom = Math.min(...ys)
    const peak = Math.max(...ys)
    const ux = xs[1] - xs[0]
    const uy = ys[1] - ys[0]
    const uz = zs[1] - zs[0]
    const vx = xs[2] - xs[0]
    const vy = ys[2] - ys[0]
    const vz = zs[2] - zs[0]
    const nx = uy * vz - uz * vy
    const ny = uz * vx - ux * vz
    const nz = ux * vy - uy * vx
    const length = Math.hypot(nx, ny, nz) || 1
    const vertical = Math.abs(ny / length) < 0.3
    if (vertical && bottom < floorTop + furnitureTop) {
      const steps = Math.ceil(
        Math.max(Math.hypot(ux, uz), Math.hypot(vx, vz)) / (cellSize / 2),
      )
      for (let a = 0; a <= steps; a++)
        for (let b = 0; a + b <= steps; b++) {
          const s = a / Math.max(steps, 1)
          const t = b / Math.max(steps, 1)
          const column = Math.floor((xs[0] + ux * s + vx * t) / cellSize)
          const row = Math.floor((zs[0] + uz * s + vz * t) / cellSize)
          if (column < 0 || row < 0 || column >= columns || row >= rows)
            continue
          const cell = row * columns + column
          low[cell] = Math.min(low[cell], bottom)
          high[cell] = Math.max(high[cell], peak)
        }
      continue
    }
    if (vertical) continue
    if (peak <= floorTop + 4) {
      const minX = Math.min(...xs)
      const maxTriX = Math.max(...xs)
      const minZ = Math.min(...zs)
      const maxTriZ = Math.max(...zs)
      for (let x = minX; x <= maxTriX; x += cellSize / 2)
        for (let z = minZ; z <= maxTriZ; z += cellSize / 2) {
          const column = Math.floor(x / cellSize)
          const row = Math.floor(z / cellSize)
          if (column < 0 || row < 0 || column >= columns || row >= rows)
            continue
          if (inside(x, z, xs, zs)) floor[row * columns + column] = 1
        }
      continue
    }
    if (bottom > furnitureTop && peak < 72) {
      const minX = Math.min(...xs)
      const maxTriX = Math.max(...xs)
      const minZ = Math.min(...zs)
      const maxTriZ = Math.max(...zs)
      for (let x = minX; x <= maxTriX; x += cellSize / 2)
        for (let z = minZ; z <= maxTriZ; z += cellSize / 2)
          if (inside(x, z, xs, zs)) mark(x, z, furniture)
    }
  }
  for (let cell = 0; cell < solid.length; cell++)
    if (
      high[cell] - low[cell] > wallHeight &&
      low[cell] < floorTop + furnitureTop
    )
      solid[cell] = wall
  dropSlivers(solid, columns, rows)
  return { columns, rows, originX, originZ, solid, floor }
}

function dropSlivers(solid: Uint8Array, columns: number, rows: number) {
  const seen = new Uint8Array(solid.length)
  for (let start = 0; start < solid.length; start++) {
    if (solid[start] !== furniture || seen[start]) continue
    const island = [start]
    seen[start] = 1
    let thick = false
    for (let index = 0; index < island.length; index++) {
      const cell = island[index]
      const column = cell % columns
      const row = Math.floor(cell / columns)
      if (
        column + 1 < columns &&
        row + 1 < rows &&
        solid[cell + 1] === furniture &&
        solid[cell + columns] === furniture &&
        solid[cell + columns + 1] === furniture
      )
        thick = true
      for (const [dc, dr] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const c = column + dc
        const r = row + dr
        const next = r * columns + c
        if (c < 0 || r < 0 || c >= columns || r >= rows) continue
        if (seen[next] || solid[next] !== furniture) continue
        seen[next] = 1
        island.push(next)
      }
    }
    if (!thick) for (const cell of island) solid[cell] = 0
  }
}

function inside(x: number, z: number, xs: number[], zs: number[]) {
  const side = (i: number, j: number) =>
    (xs[j] - xs[i]) * (z - zs[i]) - (zs[j] - zs[i]) * (x - xs[i])
  const a = side(0, 1)
  const b = side(1, 2)
  const c = side(2, 0)
  return (
    (a >= -1e-6 && b >= -1e-6 && c >= -1e-6) ||
    (a <= 1e-6 && b <= 1e-6 && c <= 1e-6)
  )
}

export function wallAt(grid: ShellGrid, x: number, y: number) {
  const column = Math.floor((x - grid.originX) / cellSize)
  const row = Math.floor((y - grid.originZ) / cellSize)
  if (column < 0 || row < 0 || column >= grid.columns || row >= grid.rows)
    return true
  return (grid.solid[row * grid.columns + column] & wall) !== 0
}

export function wallBetween(
  grid: ShellGrid,
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  const steps = Math.ceil(
    Math.hypot(to.x - from.x, to.y - from.y) / (cellSize / 2),
  )
  for (let step = 1; step < steps; step++) {
    const t = step / steps
    if (
      wallAt(grid, from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t)
    )
      return true
  }
  return false
}

export function glbPositions(buffer: ArrayBuffer) {
  const data = new DataView(buffer)
  const jsonLength = data.getUint32(12, true)
  const json = JSON.parse(
    new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLength)),
  )
  const binary = 20 + jsonLength + 8
  const read = <T>(
    accessor: {
      bufferView: number
      byteOffset?: number
      count: number
      componentType: number
    },
    width: number,
  ) => {
    const view = json.bufferViews[accessor.bufferView]
    const offset = binary + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0)
    const length = accessor.count * width
    const copy = buffer.slice(offset, offset + length * 4)
    return (
      accessor.componentType === 5126
        ? new Float32Array(copy)
        : new Uint32Array(copy)
    ) as T
  }
  const positions: number[] = []
  for (const mesh of json.meshes)
    for (const primitive of mesh.primitives) {
      const points = read<Float32Array>(
        json.accessors[primitive.attributes.POSITION],
        3,
      )
      if (primitive.indices === undefined) {
        for (const value of points) positions.push(value)
        continue
      }
      const indexAccessor = json.accessors[primitive.indices]
      const indices =
        indexAccessor.componentType === 5125
          ? read<Uint32Array>(indexAccessor, 1)
          : new Uint16Array(
              buffer.slice(
                binary +
                  (json.bufferViews[indexAccessor.bufferView].byteOffset ?? 0) +
                  (indexAccessor.byteOffset ?? 0),
                binary +
                  (json.bufferViews[indexAccessor.bufferView].byteOffset ?? 0) +
                  (indexAccessor.byteOffset ?? 0) +
                  indexAccessor.count * 2,
              ),
            )
      for (const index of indices)
        positions.push(
          points[index * 3],
          points[index * 3 + 1],
          points[index * 3 + 2],
        )
    }
  return new Float32Array(positions)
}

export function carveDoors(grid: ShellGrid, doors: readonly Footprint[]) {
  for (const door of doors)
    for (let y = door.y; y < door.y + door.height; y += cellSize)
      for (let x = door.x; x < door.x + door.width; x += cellSize) {
        const column = Math.floor((x - grid.originX) / cellSize)
        const row = Math.floor((y - grid.originZ) / cellSize)
        if (column < 0 || row < 0 || column >= grid.columns || row >= grid.rows)
          continue
        grid.solid[row * grid.columns + column] = 0
      }
  return grid
}

export function planShellGrid(
  buffer: ArrayBuffer,
  shell: NonNullable<FloorPlan['shell']>,
) {
  const grid = carveDoors(rasteriseShell(glbPositions(buffer)), shell.doors)
  for (const { x, y, width, height } of shell.infillFloors ?? []) {
    const left = Math.max(0, Math.floor((x - grid.originX) / cellSize))
    const top = Math.max(0, Math.floor((y - grid.originZ) / cellSize))
    const right = Math.min(
      grid.columns,
      Math.ceil((x + width - grid.originX) / cellSize),
    )
    const bottom = Math.min(
      grid.rows,
      Math.ceil((y + height - grid.originZ) / cellSize),
    )
    for (let row = top; row < bottom; row++)
      grid.floor.fill(1, row * grid.columns + left, row * grid.columns + right)
  }
  for (const { x, y, width, height } of shell.infillWalls ?? []) {
    const left = Math.max(0, Math.floor((x - grid.originX) / cellSize))
    const top = Math.max(0, Math.floor((y - grid.originZ) / cellSize))
    const right = Math.min(
      grid.columns,
      Math.ceil((x + width - grid.originX) / cellSize),
    )
    const bottom = Math.min(
      grid.rows,
      Math.ceil((y + height - grid.originZ) / cellSize),
    )
    for (let row = top; row < bottom; row++)
      grid.solid.fill(
        wall,
        row * grid.columns + left,
        row * grid.columns + right,
      )
  }
  return grid
}

function blockedCells(
  grid: ShellGrid,
  area: Footprint,
  furnitureOnly: boolean,
) {
  const left = Math.floor((area.x - grid.originX) / cellSize)
  const top = Math.floor((area.y - grid.originZ) / cellSize)
  const right = Math.ceil((area.x + area.width - grid.originX) / cellSize)
  const bottom = Math.ceil((area.y + area.height - grid.originZ) / cellSize)
  if (left < 0 || top < 0 || right > grid.columns || bottom > grid.rows)
    return Infinity
  let blocked = 0
  for (let row = top; row < bottom; row++)
    for (let column = left; column < right; column++) {
      const cell = row * grid.columns + column
      if (
        furnitureOnly
          ? grid.solid[cell] & furniture
          : !grid.floor[cell] || grid.solid[cell] & wall
      )
        blocked++
    }
  return blocked
}

export function shellBlocks(grid: ShellGrid, area: Footprint) {
  return blockedCells(grid, area, false) > 0
}

export function furnitureOverlap(
  grid: ShellGrid,
  { x, y, width, height }: Footprint,
) {
  const size = Math.min(24, width, height)
  return blockedCells(
    grid,
    {
      x: x + (width - size) / 2,
      y: y + (height - size) / 2,
      width: size,
      height: size,
    },
    true,
  )
}
