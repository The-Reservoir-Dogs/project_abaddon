import assert from 'node:assert/strict'
import { test } from 'node:test'
import { passageCorrection } from '../../src/engine/passage.ts'
import { groundPlan } from '../../src/floors/ground-floor/plan.ts'

test('doorway assist only corrects small lateral misses across a passage', () => {
  const { doors } = groundPlan.shell!
  const shoulder = { x: 177.5, y: 277, width: 32, height: 40 }
  assert.equal(passageCorrection(shoulder, doors, 'y', 4), -3.5)
  assert.equal(passageCorrection(shoulder, doors, 'y', 2), -2)
  assert.equal(passageCorrection({ ...shoulder, x: 110 }, doors, 'y', 4), 4)
  assert.equal(passageCorrection({ ...shoulder, x: 188 }, doors, 'y', 4), 0)
  assert.equal(passageCorrection({ ...shoulder, y: 250 }, doors, 'y', 4), 0)
  assert.equal(passageCorrection(shoulder, doors, 'x', 4), 0)
  const medBay = { ...shoulder, x: 438, y: 233 }
  assert.equal(passageCorrection(medBay, doors, 'x', 4), -3)
})
