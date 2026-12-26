import { overlap, type Footprint } from './floor-plan.ts'
import {
  cellSize,
  furnitureOverlap,
  shellBlocks,
  type ShellGrid,
} from './shell-grid.ts'

type Point = { x: number; y: number }

export type RouteField = {
  grid: ShellGrid
  steps: Int32Array
}

const directions = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const
const snapRadius = 3

export function routeField(
  grid: ShellGrid,
  solids: readonly Footprint[],
  { width, height }: { width: number; height: number },
  reaches: (area: Footprint) => boolean,
): RouteField {
  const { columns, rows } = grid
  const steps = new Int32Array(columns * rows).fill(-1)
  const open = new Uint8Array(columns * rows)
  const queue: number[] = []
  for (let cell = 0; cell < steps.length; cell++) {
    const area = { ...position(grid, cell), width, height }
    if (
      shellBlocks(grid, area) ||
      furnitureOverlap(grid, area) ||
      solids.some((solid) => overlap(area, solid))
    )
      continue
    open[cell] = 1
    if (!reaches(area)) continue
    steps[cell] = 0
    queue.push(cell)
  }
  for (const cell of queue)
    for (const [dx, dy] of directions) {
      const next = neighbour(grid, cell, dx, dy)
      if (next < 0 || !open[next] || steps[next] >= 0) continue
      steps[next] = steps[cell] + 1
      queue.push(next)
    }
  return { grid, steps }
}

export function traceRoute({ grid, steps }: RouteField, from: Point) {
  let cell = nearestOpen(grid, steps, from)
  if (cell < 0) return []
  const route = [position(grid, cell)]
  let heading: (typeof directions)[number] = directions[0]
  while (steps[cell] > 0) {
    const downhill = ([dx, dy]: (typeof directions)[number]) => {
      const next = neighbour(grid, cell, dx, dy)
      return next >= 0 && steps[next] === steps[cell] - 1
    }
    if (!downhill(heading)) heading = directions.find(downhill)!
    cell = neighbour(grid, cell, heading[0], heading[1])
    route.push(position(grid, cell))
  }
  return route
}

function nearestOpen(grid: ShellGrid, steps: Int32Array, from: Point) {
  const column = Math.round((from.x - grid.originX) / cellSize)
  const row = Math.round((from.y - grid.originZ) / cellSize)
  let best = -1
  let distance = Infinity
  for (let dy = -snapRadius; dy <= snapRadius; dy++)
    for (let dx = -snapRadius; dx <= snapRadius; dx++) {
      const c = column + dx
      const r = row + dy
      if (c < 0 || r < 0 || c >= grid.columns || r >= grid.rows) continue
      const cell = r * grid.columns + c
      if (steps[cell] < 0 || dx * dx + dy * dy >= distance) continue
      best = cell
      distance = dx * dx + dy * dy
    }
  return best
}

function neighbour(grid: ShellGrid, cell: number, dx: number, dy: number) {
  const column = (cell % grid.columns) + dx
  const row = Math.floor(cell / grid.columns) + dy
  return column < 0 || row < 0 || column >= grid.columns || row >= grid.rows
    ? -1
    : row * grid.columns + column
}

function position(grid: ShellGrid, cell: number) {
  return {
    x: grid.originX + (cell % grid.columns) * cellSize,
    y: grid.originZ + Math.floor(cell / grid.columns) * cellSize,
  }
}
