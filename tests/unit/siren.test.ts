import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createSiren } from '../../src/engine/siren.ts'

test('siren resumes on the next input when the browser suspends it', () => {
  const page = new EventTarget()
  let resumed = 0
  const node = () => ({
    gain: { value: 0, setTargetAtTime() {} },
    frequency: { value: 0 },
    connect: (next: unknown) => next,
    start() {},
  })
  class Context {
    state = 'suspended'
    currentTime = 0
    createGain = node
    createOscillator = node
    async resume() {
      resumed++
      throw new Error('denied')
    }
    async close() {}
  }
  for (const [key, value] of Object.entries({
    window: page,
    document: { hidden: false },
    navigator: { userActivation: { hasBeenActive: true } },
    AudioContext: Context,
  }))
    Object.defineProperty(globalThis, key, { value, configurable: true })
  const siren = createSiren()
  siren.update(0)
  page.dispatchEvent(new Event('pointerdown'))
  assert.equal(resumed, 1)
  siren.destroy()
  page.dispatchEvent(new Event('keydown'))
  assert.equal(resumed, 1)
})
