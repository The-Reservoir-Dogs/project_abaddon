import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  bodyClear,
  bodyRadius,
  walkNpc,
  type NpcMotion,
} from '../../src/engine/wander.ts'
import type { NpcAttributes } from '../../src/engine/world.ts'

const settings: NpcAttributes = {
  job: 'Technician',
  avatar: 'teal',
  behavior: 'wander',
  wanderRadius: 100,
  speed: 40,
}
const home = { x: 100, y: 100 }

test('picks a random destination, pauses near the player, then resumes', () => {
  const motion: NpcMotion = { ...home }
  assert.equal(
    walkNpc(
      motion,
      home,
      settings,
      0.1,
      false,
      () => true,
      () => 0,
    ),
    false,
  )
  assert.deepEqual(motion.target, { x: 135, y: 100 })
  assert.equal(
    walkNpc(motion, home, settings, 0.1, true, () => true),
    false,
  )
  assert.equal(motion.x, home.x)
  assert.equal(
    walkNpc(motion, home, settings, 0.1, false, () => true),
    true,
  )
  assert.equal(motion.x, 104)
  assert.equal(
    walkNpc(motion, home, settings, 0.1, false, () => false),
    false,
  )
  assert.equal(motion.target, undefined)
  assert.equal(
    walkNpc(
      motion,
      home,
      { ...settings, behavior: 'idle' },
      0.1,
      false,
      () => true,
    ),
    false,
  )
  assert.equal(motion.x, 104)
})

test('chipped workers walk out, return home and rest', () => {
  const motion: NpcMotion = { ...home }
  walkNpc(
    motion,
    home,
    { ...settings, speed: 500 },
    0.1,
    false,
    () => true,
    () => 0,
  )
  for (let i = 0; i < 60 && (motion.rest ?? 0) < 2.5; i++)
    walkNpc(
      motion,
      home,
      { ...settings, speed: 500 },
      0.1,
      false,
      () => true,
      () => 0,
    )
  assert.ok(Math.abs(motion.x - home.x) < 1e-9)
  assert.ok((motion.rest ?? 0) >= 2.5)
})

test('bodies of radius 14 cannot overlap but can slide apart', () => {
  const other = [{ x: 100, y: 100 }]
  assert.equal(bodyRadius, 14)
  assert.equal(bodyClear({ x: 140, y: 100 }, { x: 125, y: 100 }, other), false)
  assert.equal(bodyClear({ x: 140, y: 100 }, { x: 129, y: 100 }, other), true)
  assert.equal(bodyClear({ x: 120, y: 100 }, { x: 124, y: 100 }, other), true)
  assert.equal(bodyClear({ x: 120, y: 100 }, { x: 118, y: 100 }, other), false)
})

test('a blocked npc drops its target and picks a new one', () => {
  const motion: NpcMotion = { ...home, target: { x: 150, y: 100 } }
  const blocked = (x: number) => x < 101
  assert.equal(
    walkNpc(motion, home, settings, 0.1, false, blocked, () => 0),
    false,
  )
  assert.equal(motion.target, undefined)
  assert.equal(motion.x, 100)
  walkNpc(
    motion,
    home,
    settings,
    0.1,
    false,
    () => true,
    () => 0.5,
  )
  assert.ok(motion.target)
})
