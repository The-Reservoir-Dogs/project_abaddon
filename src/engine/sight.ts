import { wallAt, type ShellGrid } from './shell-grid.ts'

const reach = 200
const halfAngle = 30

export function sightEdge(
  grid: ShellGrid,
  from: { x: number; y: number },
  angle: number,
) {
  const edge: { x: number; y: number }[] = []
  for (let turn = -halfAngle; turn <= halfAngle; turn += 3) {
    const heading = ((angle + turn) * Math.PI) / 180
    const dx = Math.sin(heading)
    const dy = -Math.cos(heading)
    let length = 0
    while (
      length < reach &&
      !wallAt(grid, from.x + dx * (length + 4), from.y + dy * (length + 4))
    )
      length += 4
    edge.push({ x: from.x + dx * length, y: from.y + dy * length })
  }
  return edge
}
