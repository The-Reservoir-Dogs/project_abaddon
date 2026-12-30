import type { Footprint, ShellDoor } from './floor-plan.ts'
import type { SceneObject } from './world.ts'

const model = { width: 152, depth: 128 }
const wall = 10
const front = 12
const doorLeft = 40
const doorWidth = 72

function part(
  lift: Footprint,
  x: number,
  y: number,
  width: number,
  depth: number,
): Footprint {
  const across = lift.width / model.width
  const along = lift.height / model.depth
  return {
    x: lift.x + x * across,
    y: lift.y + y * along,
    width: width * across,
    height: depth * along,
  }
}

const frontRow = model.depth - front

export function liftDoorway(lift: Footprint): ShellDoor {
  return { ...part(lift, doorLeft, frontRow, doorWidth, front), axis: 'x' }
}

export function solidParts(object: SceneObject): Footprint[] {
  if (object.kind !== 'elevator') return [object]
  const { width, depth } = model
  const jamb = doorLeft - wall
  const parts = [
    part(object, 0, 0, wall, depth),
    part(object, width - wall, 0, wall, depth),
    part(object, wall, 0, width - 2 * wall, wall),
    part(object, wall, frontRow, jamb, front),
    part(object, doorLeft + doorWidth, frontRow, jamb, front),
  ]
  const { attrs } = object
  if (attrs && 'doorState' in attrs && attrs.doorState === 'closed')
    parts.push(liftDoorway(object))
  return parts
}

export function insideCabin(lift: Footprint, body: Footprint) {
  const cabin = part(lift, wall, wall, model.width - 2 * wall, frontRow - wall)
  return (
    body.x >= cabin.x &&
    body.y >= cabin.y &&
    body.x + body.width <= cabin.x + cabin.width &&
    body.y + body.height <= cabin.y + cabin.height
  )
}
