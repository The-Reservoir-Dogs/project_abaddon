import { groundPlan } from '../../src/floors/ground-floor/plan.ts'
import {
  furnitureOverlap,
  planShellGrid,
  shellBlocks,
} from '../../src/engine/shell-grid.ts'
import { overlap } from '../../src/engine/floor-plan.ts'
import { solidParts } from '../../src/engine/lift.ts'
import type { SceneObject } from '../../src/engine/world.ts'

// In-room standing positions, not door thresholds or labels' nearest tile.
const interiors = [
  [144, 248],
  [524, 224],
  [864, 392],
  [1128, 408],
  [696, 408],
  [144, 536],
  [672, 544],
  [1280, 816],
  [704, 944],
] as const

export function traceRooms(rows: SceneObject[], buffer: ArrayBuffer) {
  const { doors } = groundPlan.shell!
  const grid = planShellGrid(buffer, groundPlan.shell!)
  const player = rows.find(({ kind }) => kind === 'player')!
  const { x, y, width, height } = player
  const props = rows
    .filter((object) => object.solid && object !== player)
    .flatMap(solidParts)
  const stand = (x: number, y: number) => {
    const area = { x, y, width, height }
    return (
      !shellBlocks(grid, area) &&
      !furnitureOverlap(grid, area) &&
      !props.some((prop) => overlap(area, prop))
    )
  }
  // Use cardinal steps aligned to half cells. At these positions, passability
  // of both ends implies the swept 32×40 rectangle is also clear.
  const positions = [[x, y]]
  const seen = new Set([`${x},${y}`])
  for (const [x, y] of positions)
    for (const [dx, dy] of [
      [4, 0],
      [-4, 0],
      [0, 4],
      [0, -4],
    ]) {
      const nx = x + dx
      const ny = y + dy
      const key = `${nx},${ny}`
      if (seen.has(key) || !stand(nx, ny)) continue
      positions.push([nx, ny])
      seen.add(key)
    }
  const missing = groundPlan.rooms
    .filter((room, index) => {
      const [x, y] = interiors[index]
      return (
        !seen.has(`${x},${y}`) ||
        x < room.x ||
        y < room.y ||
        x + width > room.x + room.width ||
        y + height > room.y + room.height
      )
    })
    .map(({ label }) => label)
  // Verify the entire east-portal crossing, not a rectangle that merely
  // touches its near side. This route is reversible with static blockers.
  const eastDoor = doors.find((door) => door.x === 1216 && door.y === 800)!
  const west = eastDoor.x - width
  const east = eastDoor.x + eastDoor.width
  const crossing = [804, 808, 812, 816, 820, 824].some((y) => {
    if (!seen.has(`${west},${y}`)) return false
    for (let x = west; x <= east; x += 4) if (!stand(x, y)) return false
    return true
  })
  return {
    missing,
    spawn: { x, y, width, height },
    spawnClear: stand(x, y),
    opsAisleClear: [424, 432].every((x) =>
      [408, 432, 456, 480, 504, 512].every((y) => stand(x, y)),
    ),
    crossing,
    wallBlocked: !stand(1216, 864),
    liftBoards: seen.has('1300,232'),
    liftWallBlocked: !stand(1236, 232),
    bakedFurnitureClear:
      furnitureOverlap(grid, { x: 568, y: 240, width, height }) === 0,
    outsideBlocked: !stand(64, 1000),
  }
}
