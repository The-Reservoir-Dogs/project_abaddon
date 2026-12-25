import { chippedSpeed } from './characters.ts'
import type { NpcAttributes } from './world.ts'

type Point = { x: number; y: number }
export type NpcMotion = Point & {
  target?: Point
  direction?: number
  rest?: number
  heading?: number
  away?: boolean
}
export const interactionRadius = 52

export function walkNpc(
  motion: NpcMotion,
  home: Point,
  settings: NpcAttributes,
  dt: number,
  nearPlayer: boolean,
  clear: (x: number, y: number) => boolean,
  random = Math.random,
) {
  if (nearPlayer || settings.behavior === 'idle') return false
  if (motion.rest && motion.rest > 0) {
    motion.rest = Math.max(0, motion.rest - dt)
    return false
  }
  if (!motion.target && motion.away) {
    motion.target = { x: home.x, y: home.y }
    motion.away = false
  }
  if (!motion.target) {
    const angle = random() * 2 * Math.PI
    const distance = (0.35 + random() * 0.65) * settings.wanderRadius
    const x = home.x + Math.cos(angle) * distance
    const y = home.y + Math.sin(angle) * distance
    if (clear(x, y)) {
      motion.target = { x, y }
      motion.away = true
    }
    return false
  }
  const dx = motion.target.x - motion.x
  const dy = motion.target.y - motion.y
  const distance = Math.hypot(dx, dy)
  const step = Math.min(distance, Math.min(settings.speed, chippedSpeed) * dt)
  if (step === 0) {
    motion.target = undefined
    return false
  }
  const x = motion.x + (dx * step) / distance
  const y = motion.y + (dy * step) / distance
  if (!clear(x, y)) {
    motion.target = undefined
    return false
  }
  motion.x = x
  motion.y = y
  if (step === distance) {
    const atHome = !motion.away
    motion.target = undefined
    motion.rest = atHome ? 2.5 + random() * 3 : 0.8 + random() * 1.2
  }
  motion.heading = Math.atan2(dx, dy)
  motion.direction =
    Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : dy < 0 ? 3 : 0
  return true
}

export const bodyRadius = 14

export function bodyClear(
  from: Point,
  to: Point,
  others: Iterable<Point>,
  radius = bodyRadius,
) {
  const reach = radius * 2
  for (const other of others) {
    const after = Math.hypot(to.x - other.x, to.y - other.y)
    if (after >= reach) continue
    const before = Math.hypot(from.x - other.x, from.y - other.y)
    if (after <= before) return false
  }
  return true
}
