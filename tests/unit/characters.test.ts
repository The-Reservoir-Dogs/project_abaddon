import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  chippedSpeed,
  clipTimeScale,
  playerModel,
  staffModel,
  turnToward,
  walkClipSpeed,
} from '../../src/engine/characters.ts'

test('clip time scale follows movement speed', () => {
  assert.equal(clipTimeScale('Idle', 0), 1)
  assert.equal(clipTimeScale('Walk', walkClipSpeed), 1)
  assert.ok(Math.abs(clipTimeScale('Walk', chippedSpeed) - 0.8) < 0.05)
  assert.equal(clipTimeScale('Walk', 10000), 2)
  assert.equal(clipTimeScale('Walk', 1), 0.5)
})

test('turning eases toward the target along the short arc', () => {
  const step = turnToward(0, Math.PI / 2, 1 / 60)
  assert.ok(step > 0 && step < Math.PI / 2)
  assert.ok(turnToward(3, -3, 1 / 60) > 3)
  assert.ok(Math.abs(turnToward(0, 1, 10) - 1) < 1e-6)
})

test('staff never uses the Apollyon bot and player has its own rig', () => {
  for (const id of ['a', 'bb', 'ccc', 'dddd'])
    assert.notEqual(staffModel('', id), 'apollyon-bot')
  assert.notEqual(playerModel, 'apollyon-bot')
})
