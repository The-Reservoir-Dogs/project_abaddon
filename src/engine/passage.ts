import type { Footprint, ShellDoor } from './floor-plan.ts'

// Allow a small shoulder correction at a doorway, never a snap to its center.
// The caller still tests the correction against walls, objects, and characters.
export function passageCorrection(
  area: Footprint,
  doors: readonly ShellDoor[],
  crossing: 'x' | 'y',
  budget: number,
) {
  const alongX = crossing === 'y'
  const start = alongX ? area.x : area.y
  const span = alongX ? area.width : area.height
  const edge = alongX ? area.y : area.x
  const depth = alongX ? area.height : area.width
  for (const door of doors) {
    if (door.axis === crossing) continue
    const entry = alongX ? door.y : door.x
    const thickness = alongX ? door.height : door.width
    if (edge + depth <= entry || edge >= entry + thickness) continue
    const left = alongX ? door.x : door.y
    const right = left + (alongX ? door.width : door.height) - span
    if (right - left < 4) continue
    const delta =
      start < left ? left + 2 - start : start > right ? right - 2 - start : 0
    if (Math.abs(delta) <= 8 && delta)
      return Math.sign(delta) * Math.min(budget, Math.abs(delta))
  }
  return 0
}
