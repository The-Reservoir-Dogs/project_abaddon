import type { createCanvas } from '../engine/canvas.ts'
import { wallSections, type FloorPlan } from '../engine/floor-plan.ts'
import { cellSize, wallAt, type ShellGrid } from '../engine/shell-grid.ts'

type Engine = ReturnType<typeof createCanvas>
type View = NonNullable<ReturnType<Engine['view']>>
type Guide = ReturnType<Engine['guide']>
type Point = { x: number; y: number }

const size = 208
const walkRange = 190
const runRange = 250
const edge = 12
const cyan = '#5ef6ff'
const yellow = '#fcee0a'
const red = '#ff5a52'
const icons: Record<string, string> = {
  terminal: 'M-4-4H4V4H-4Z',
  desktop: 'M-4-3H4V2H-4ZM-2 4H2',
  elevator: 'M0-5L4-1H-4ZM0 5L4 1H-4Z',
  npc: 'M3 0A3 3 0 1 1-3 0A3 3 0 1 1 3 0Z',
  'server-rack': 'M-3-5H3V5H-3ZM-3-2H3M-3 1H3',
  'cooling-unit': 'M5 0A5 5 0 1 1-5 0A5 5 0 1 1 5 0ZM-3-3L3 3M3-3L-3 3',
  generator: 'M1-6L-4 1H-1L-2 6L4-1H1Z',
  'power-distribution-unit': 'M-4-2H4V1L2 4H-2L-4 1ZM-2-2V-6M2-2V-6M0 4V6',
  'surveillance-camera': 'M-6-3H2V3H-6ZM2-1L6-3V3L2 1Z',
  alarm: 'M-5 3L-3 1V-2L-1-5H1L3-2V1L5 3ZM-1 5H1',
}
const iconPaths = new Map(
  Object.entries(icons).map(([kind, path]) => [kind, new Path2D(path)]),
)
const arrow = new Path2D('M0-7L5 6L0 3L-5 6Z')
const diamond = new Path2D('M0-7L7 0L0 7L-7 0Z')

function drawFloor(plan: FloorPlan, grid: ShellGrid | undefined) {
  const map = document.createElement('canvas')
  map.width = Math.max(...plan.rooms.map((room) => room.x + room.width)) + 16
  map.height = Math.max(...plan.rooms.map((room) => room.y + room.height)) + 16
  const context = map.getContext('2d')!
  context.fillStyle = '#1c5a5c99'
  context.strokeStyle = '#c9dfe2'
  context.lineWidth = 3
  if (!grid) {
    for (const { x, y, width, height } of plan.rooms)
      context.fillRect(x, y, width, height)
    for (const { x, y, width, height, portal } of wallSections(plan))
      if (!portal) context.strokeRect(x, y, width, height)
    return map
  }
  context.beginPath()
  for (let row = 0; row < grid.rows; row++)
    for (let column = 0; column < grid.columns; column++) {
      if (!grid.floor[row * grid.columns + column]) continue
      const x = grid.originX + column * cellSize
      const y = grid.originZ + row * cellSize
      const middle = { x: x + cellSize / 2, y: y + cellSize / 2 }
      if (wallAt(grid, middle.x, middle.y)) continue
      context.fillRect(x, y, cellSize, cellSize)
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        if (!wallAt(grid, middle.x + dx * cellSize, middle.y + dy * cellSize))
          continue
        const wallX = middle.x + (dx * cellSize) / 2
        const wallY = middle.y + (dy * cellSize) / 2
        context.moveTo(wallX - (dy * cellSize) / 2, wallY - (dx * cellSize) / 2)
        context.lineTo(wallX + (dy * cellSize) / 2, wallY + (dx * cellSize) / 2)
      }
    }
  context.stroke()
  return map
}

export function createMinimap(canvas: HTMLCanvasElement, compass: HTMLElement) {
  const context = canvas.getContext('2d')!
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let floor: HTMLCanvasElement | undefined
  let drawnPlan: FloorPlan | undefined
  let drawnGrid: ShellGrid | undefined
  let range = walkRange

  return {
    draw(view: View, guide: Guide) {
      if (!floor || drawnPlan !== view.plan || drawnGrid !== view.grid) {
        floor = drawFloor(view.plan, view.grid)
        drawnPlan = view.plan
        drawnGrid = view.grid
      }
      const ratio = Math.min(devicePixelRatio, 2)
      if (canvas.width !== Math.round(size * ratio))
        canvas.width = canvas.height = Math.round(size * ratio)
      const wanted = view.running ? runRange : walkRange
      range = reducedMotion.matches ? wanted : range + (wanted - range) * 0.08
      const scale = size / 2 / range
      const cos = Math.cos(view.yaw)
      const sin = Math.sin(view.yaw)
      const toMap = ({ x, y }: Point) => {
        const dx = (x - view.x) * scale
        const dy = (y - view.y) * scale
        return { x: dx * cos - dy * sin, y: dx * sin + dy * cos }
      }
      const stamp = (
        path: Path2D,
        { x, y }: Point,
        color: string,
        filled: boolean,
      ) => {
        context.save()
        context.translate(x, y)
        context.fillStyle = filled ? color : '#070b12'
        context.strokeStyle = color
        context.lineWidth = 1.5
        context.fill(path)
        context.stroke(path)
        context.restore()
      }

      context.setTransform(1, 0, 0, 1, 0, 0)
      context.clearRect(0, 0, canvas.width, canvas.height)
      context.setTransform(
        ratio,
        0,
        0,
        ratio,
        canvas.width / 2,
        canvas.height / 2,
      )
      context.save()
      context.rotate(view.yaw)
      context.scale(scale, scale)
      context.translate(-view.x, -view.y)
      context.drawImage(floor, 0, 0)
      if (guide?.room) {
        const { x, y, width, height } = guide.room
        context.fillStyle = `${yellow}2e`
        context.fillRect(x, y, width, height)
      }
      context.strokeStyle = '#6f8f96'
      context.lineWidth = 1 / scale
      for (const { object, at } of view.objects)
        if (object.solid)
          context.strokeRect(at.x, at.y, object.width, object.height)
      if (guide?.route.length) {
        context.strokeStyle = yellow
        context.lineWidth = 2.5 / scale
        context.setLineDash([2.5 / scale, 4 / scale])
        context.beginPath()
        context.moveTo(view.x, view.y)
        for (const { x, y } of guide.route) context.lineTo(x, y)
        context.stroke()
      }
      context.restore()

      for (const { object, at } of view.objects) {
        const path =
          iconPaths.get(object.assetKey ?? '') ?? iconPaths.get(object.kind)
        if (path)
          stamp(
            path,
            toMap({
              x: at.x + object.width / 2,
              y: at.y + object.height / 2,
            }),
            object.kind === 'npc' ? red : cyan,
            object.kind === 'terminal',
          )
      }
      if (guide) {
        const goal = guide.room ?? guide.object
        const point = toMap({
          x: goal.x + goal.width / 2,
          y: goal.y + goal.height / 2,
        })
        const limit = size / 2 - edge
        const outside = Math.max(
          1,
          Math.abs(point.x) / limit,
          Math.abs(point.y) / limit,
        )
        stamp(
          diamond,
          { x: point.x / outside, y: point.y / outside },
          yellow,
          true,
        )
      }
      stamp(arrow, { x: 0, y: 0 }, cyan, true)
      compass.style.rotate = `${view.yaw}rad`
    },
  }
}
