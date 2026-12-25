export type Footprint = { x: number; y: number; width: number; height: number }
export type ShellDoor = Footprint & { axis: 'x' | 'y'; frame?: boolean }

export type FloorPlan = {
  rooms: readonly (Footprint & {
    label: string
    hint?: string
    color: number
    accent: number
  })[]
  bulkheads: readonly {
    x: number
    y: number
    end: number
    axis: 'x' | 'y'
    openings?: readonly number[]
  }[]
  shell?: {
    asset: string
    deckY?: number
    doors: readonly ShellDoor[]
    infillWalls?: readonly Footprint[]
    infillFloors?: readonly Footprint[]
  }
}

export const ceilingHeight = 188
export const wallDepth = 16
export const portalWidth = 112

export function* wallSections(plan: FloorPlan) {
  for (const { x, y, end, axis, openings = [] } of plan.bulkheads) {
    const horizontal = axis === 'x'
    const rect = (start: number, stop: number) => ({
      x: horizontal ? start : x - wallDepth / 2,
      y: horizontal ? y - wallDepth / 2 : start,
      width: horizontal ? stop - start : wallDepth,
      height: horizontal ? wallDepth : stop - start,
    })
    let start = horizontal ? x : y
    for (const opening of openings) {
      const left = opening - portalWidth / 2
      const right = opening + portalWidth / 2
      yield { ...rect(start, left), portal: false, axis }
      yield { ...rect(left, right), portal: true, axis }
      start = right
    }
    yield { ...rect(start, end), portal: false, axis }
  }
}

export function overlap(a: Footprint, b: Footprint) {
  const width = Math.max(
    0,
    Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x),
  )
  const height = Math.max(
    0,
    Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y),
  )
  return width * height
}

export function inRooms(plan: FloorPlan, { x, y, width, height }: Footprint) {
  return [
    [x, y],
    [x + width, y],
    [x, y + height],
    [x + width, y + height],
  ].every(([px, py]) =>
    plan.rooms.some(
      (room) =>
        px >= room.x &&
        px <= room.x + room.width &&
        py >= room.y &&
        py <= room.y + room.height,
    ),
  )
}

export function fitsFloor(plan: FloorPlan, footprint: Footprint) {
  return (
    inRooms(plan, footprint) &&
    !Array.from(wallSections(plan)).some(
      (wall) => !wall.portal && overlap(wall, footprint),
    )
  )
}
