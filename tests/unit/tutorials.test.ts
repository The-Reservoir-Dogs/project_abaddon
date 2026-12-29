import assert from 'node:assert/strict'
import test from 'node:test'
import {
  nextTutorial,
  tutorials,
  type TutorialState,
} from '../../src/floors/ground-floor/tutorials.ts'

const idle: TutorialState = {
  missing: false,
  speaking: false,
  editorOpen: false,
  inspecting: false,
  atServer: false,
  hasResults: false,
  atLift: false,
  explored: false,
  missionIconVisible: false,
}
const next = (state: Partial<TutorialState>, seen: string[] = []) =>
  nextTutorial(seen, { ...idle, ...state })?.id

test('each story step offers its tutorial once, in order', () => {
  const opening = { beat: 'desktop-message' }
  assert.equal(next(opening), 'dialogue')
  assert.equal(next(opening, ['dialogue']), 'action')
  assert.equal(next(opening, ['dialogue', 'action']), undefined)

  const search = { beat: 'find-server' }
  assert.equal(next(search), 'minimap')
  assert.equal(next(search, ['minimap']), 'move')
  assert.equal(next(search, ['minimap', 'move']), undefined)
})

test('editor tutorials wait for the control they explain', () => {
  assert.equal(next({ beat: 'inspect-database' }), undefined)
  assert.equal(next({ beat: 'inspect-database', editorOpen: true }), 'editor')
  assert.equal(next({ beat: 'list-desktops', editorOpen: true }), undefined)
  assert.equal(
    next({ beat: 'list-desktops', editorOpen: true, hasResults: true }),
    'results',
  )
  assert.equal(
    next({ beat: 'find-own-desktop', editorOpen: true }),
    'parameter',
  )
  assert.equal(next({ beat: 'operate-lift' }), undefined)
  assert.equal(next({ beat: 'operate-lift', atLift: true }), 'world-data')
  assert.equal(
    next({ beat: 'operate-lift', atLift: true, editorOpen: true }),
    undefined,
  )
})

test('a missing mission object explains recovery before anything else', () => {
  assert.equal(next({ missing: true, atServer: true }), 'recovery')
})

test('the inspect tutorial waits for the server, even before the move hint is done', () => {
  const search = { beat: 'find-server', atServer: true }
  assert.equal(next(search, ['minimap', 'move']), 'inspect')
  assert.equal(next(search, ['minimap']), 'inspect')
})

test('yellow mission icon tutorial waits for a visible server-search marker', () => {
  const seen = ['minimap', 'move']
  const search = { beat: 'find-server', missionIconVisible: true }
  assert.equal(next({ beat: 'find-server' }, seen), undefined)
  assert.equal(next(search, seen), 'mission-icon')
  assert.equal(next({ ...search, editorOpen: true }, seen), undefined)
  assert.equal(next({ ...search, beat: 'inspect-database' }, seen), undefined)
  assert.equal(next(search, [...seen, 'mission-icon']), undefined)
  assert.equal(next({ ...search, atServer: true }, seen), 'mission-icon')
  assert.equal(
    next({ ...search, atServer: true }, [...seen, 'mission-icon']),
    'inspect',
  )
  assert.equal(next({ ...search, missing: true }, seen), 'recovery')
})

test('legacy skipped tutorials stay skipped until replay clears their IDs', () => {
  const legacySkipped = tutorials
    .filter(({ id }) => id !== 'mission-icon')
    .map(({ id }) => id)
  const search = { beat: 'find-server', missionIconVisible: true }
  assert.equal(next(search, legacySkipped), undefined)
  assert.equal(next(search), 'minimap')
  assert.equal(next(search, ['minimap', 'move']), 'mission-icon')
})

test('the parameter tutorial waits until its field is shown', () => {
  assert.equal(
    next({ beat: 'find-own-desktop', editorOpen: true, inspecting: true }),
    undefined,
  )
})

test('losing a mission object does not finish the hint on screen', () => {
  for (const { id, until } of tutorials)
    assert.ok(!until?.({ ...idle, missing: true }), id)
})

test('the action hint waits until the caller stops speaking', () => {
  const beat = 'desktop-message'
  assert.equal(next({ beat, speaking: true }, ['dialogue']), undefined)
  assert.equal(next({ beat }, ['dialogue']), 'action')
})
