import assert from 'node:assert/strict'
import { test } from 'node:test'
import { diffScene } from '../../src/engine/reconcile.ts'
import type { SceneObject } from '../../src/engine/world.ts'

const object = (id: string, source = 'objects'): SceneObject => ({
  source,
  id,
  kind: 'prop',
  x: 0,
  y: 0,
  width: 24,
  height: 16,
  layer: 0,
  label: id,
  solid: false,
  assetKey: null,
  ctaKey: null,
  attrs: null,
})

test('reconciles adds, updates and removals without conflating table-local IDs', () => {
  const unchanged = object('shared')
  const removed = object('obsolete')
  const before = object('shared', 'another-table')
  const moved = { ...before, x: 40 }
  const added = object('new')

  assert.deepEqual(
    diffScene([unchanged, removed, before], [{ ...unchanged }, moved, added]),
    {
      removed: [removed],
      updated: [moved],
      added: [added],
    },
  )
})
