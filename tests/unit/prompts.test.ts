import assert from 'node:assert/strict'
import test from 'node:test'
import { promptLabels } from '../../src/engine/gamepad.ts'

test('prompts name the button on the device in use', () => {
  const labels = (id?: string) => {
    const { interact, open, menu } = promptLabels(
      id === undefined ? undefined : { id },
    )
    return [interact, open, menu]
  }
  assert.deepEqual(labels(), ['F', 'E', 'Esc'])
  assert.deepEqual(labels('Xbox 360 Controller (Vendor: 045e)'), [
    'A',
    'Y',
    'Menu',
  ])
  assert.deepEqual(labels('Wireless Controller (Vendor: 054c Product: 0ce6)'), [
    '✕',
    '△',
    'Options',
  ])
  assert.deepEqual(labels('Pro Controller (Vendor: 057e Product: 2009)'), [
    'B',
    'X',
    '+',
  ])
  assert.deepEqual(labels('Kzly Gamepad (Vendor: 0079 Product: 181c)'), [
    'A',
    'Y',
    'Esc',
  ])
})
