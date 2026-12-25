import {
  FloorDisconnectedError,
  loadMissionGuidance,
  requestFloor,
} from './db/floor-client.ts'
import type { Guidance } from './db/gameplay.ts'
import type { RunnerRequest } from './db/protocol.ts'
import type { SceneObject } from './engine/world.ts'
import { createCanvas } from './engine/canvas.ts'
import type { GamepadInput } from './engine/gamepad.ts'
import {
  floorCatalog,
  groundFloor,
  playerName,
  secondFloor,
} from './floors/catalog.ts'
import { objectTable, sqlLiteral } from './floors/sql-tables.ts'
import { moveEditorFocus, sqlTokens } from './ui/sql-tokens.ts'
import { emptyProgress, openProgress } from './game/progress.ts'
import { activeSlot, bindSaveButtons } from './game/save-transfer.ts'
import { element, overlayTop, place, showResult } from './ui/overlays.ts'
import './ui/game.css'

const canvas = element<HTMLCanvasElement>('world')
const status = element('status')
const toolbar = element('controls')
const roomName = element('room-name')
const roomHint = element('room-hint')
const dialogue = element('dialogue')
const speaker = element('speaker')
const lines = element('lines')
const objectSource = element('object-source')
const inspector = element('object-inspector')
const browseTable = element<HTMLButtonElement>('browse-table')
const listeners = new AbortController()
const storyAction = element<HTMLButtonElement>('story-action')
const worldAction = element<HTMLButtonElement>('world-action')
const editor = element<HTMLFormElement>('editor')
const sql = element<HTMLTextAreaElement>('sql')
const predictions = sqlTokens(element('sql-tokens'), sql)
element('clear-sql').onclick = () => {
  sql.value = ''
  predictions.refresh()
}
const openButton = element<HTMLButtonElement>('open-editor')
const runButton = element<HTMLButtonElement>('run-query')
const resetButton = element<HTMLButtonElement>('reset')
const resetDialog = element<HTMLDialogElement>('reset-dialog')
const queryStatus = element('query-status')
const results = element('results')
const parameter = element('parameter')
const floorTitle = element('floor-title')
const saveId = activeSlot()
let floorId: keyof typeof floorCatalog = groundFloor
let progress = emptyProgress()
let checkpoints: Guidance[] = []
let scene: readonly SceneObject[] = []
const labels = new Map<string, string>()
let store: Awaited<ReturnType<typeof openProgress>>
let ready = false
let busy = false
let recoveryRequired = false
let waitingForLift = false
let action:
  { id: string; label: string; key: string; source: string } | undefined
let lastDialogue = ''
let disposed = false

const beat = () =>
  floorId === groundFloor
    ? checkpoints.find((item) => !progress.completed.includes(item.id))
    : undefined
const guidanceAnchor = (id: string) =>
  checkpoints.find((item) => item.id === id)?.anchor
const show = (
  objects: readonly SceneObject[],
  plan?: Parameters<typeof engine.apply>[1],
) => {
  scene = objects
  for (const object of objects)
    if (object.label) labels.set(object.id, object.label)
  engine.apply(objects, plan)
}
const missingAnchor = () => {
  if (floorId !== groundFloor || !ready) return undefined
  return checkpoints
    .filter((item) => !progress.completed.includes(item.id))
    .map((item) => item.anchor)
    .find(
      (anchor) =>
        !scene.some(
          (object) =>
            object.source === anchor.source && object.id === anchor.id,
        ),
    )
}
const playerAnchor = () => {
  const player = scene.find((object) => object.kind === 'player')
  return player && engine.anchor(player)
}
const visibleAnchor = (
  target: Parameters<typeof engine.anchor>[0],
  edge?: 'top' | 'bottom',
) => {
  const point = engine.anchor(target, edge) ??
    playerAnchor() ?? {
      x: innerWidth / 2,
      y: innerHeight / 2,
    }
  return {
    x: Math.max(80, Math.min(innerWidth - 80, point.x)),
    y: Math.max(160, Math.min(innerHeight - 120, point.y)),
  }
}
const liftAnchor = () => guidanceAnchor('operate-lift')
const serverAnchor = () => guidanceAnchor('inspect-database')
const request = (
  data:
    | Omit<Extract<RunnerRequest, { type: 'run' }>, 'saveId' | 'floorId'>
    | { type: 'snapshot' | 'reset' },
) => requestFloor({ ...data, floorId, saveId })
const closeButton = element<HTMLButtonElement>('close-editor')
let heldButtons: boolean[] = []
let stickTilted = false
const engine = (() => {
  try {
    return createCanvas(
      canvas,
      floorCatalog[groundFloor].plan,
      (pad) => {
        updateOverlays()
        updateGamepad(pad)
      },
      () =>
        ready &&
        !disposed &&
        !waitingForLift &&
        editor.hidden &&
        !resetDialog.open,
    )
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : String(error)
    throw error
  }
})()

function updateGamepad(pad: GamepadInput | undefined) {
  const buttons = pad?.buttons.map((button) => button.pressed) ?? []
  const pressed = (index: number) =>
    Boolean(buttons[index] && !heldButtons[index])
  const [confirm, back, story, open] = [
    pressed(0),
    pressed(1),
    pressed(2),
    pressed(3),
  ]
  const [, , x = 0, y = 0] = pad?.axes ?? []
  const tilt = Math.max(Math.abs(x), Math.abs(y))
  const stickMove = !stickTilted && tilt >= 0.6
  if (stickMove || tilt <= 0.3) stickTilted = stickMove
  const [dx, dy] = stickMove
    ? Math.abs(x) > Math.abs(y)
      ? [Math.sign(x), 0]
      : [0, Math.sign(y)]
    : [
        Number(pressed(15)) - Number(pressed(14)),
        Number(pressed(13)) - Number(pressed(12)),
      ]
  heldButtons = buttons
  if (!ready || disposed || resetDialog.open) return
  if (!editor.hidden) {
    if (back || open) closeEditor()
    else if (dx || dy) moveEditorFocus(editor, dx, dy)
    else if (
      confirm &&
      editor.contains(document.activeElement) &&
      document.activeElement instanceof HTMLButtonElement
    ) {
      document.activeElement.click()
    }
    return
  }
  if (open) showEditor(action?.key === 'lift')
  else if (confirm && !worldAction.hidden) worldAction.click()
  else if ((confirm || story) && !dialogue.hidden && !storyAction.hidden)
    storyAction.click()
}

function updateOverlays() {
  if (!ready || disposed) return
  const room = engine.currentRoom()
  const label = room?.label ?? ''
  const hint = room?.hint ?? ''
  if (roomName.textContent !== label) roomName.textContent = label
  if (roomHint.textContent !== hint) roomHint.textContent = hint
  roomHint.hidden = !hint || !editor.hidden
  const missing = missingAnchor()
  const current = missing ? undefined : beat()
  const lift =
    current?.liftRange && engine.nearest('operate-lift', liftAnchor())
  const storyAnchor =
    current?.liftRange && !lift ? serverAnchor() : current?.anchor
  const fallback = missing && beat()?.anchor
  const storyPoint = waitingForLift
    ? undefined
    : missing
      ? fallback && engine.anchor(fallback)
      : storyAnchor && visibleAnchor(storyAnchor)
  const showStory =
    storyPoint &&
    storyPoint.x >= 0 &&
    storyPoint.x <= innerWidth &&
    storyPoint.y >= 0 &&
    storyPoint.y <= innerHeight
  const key = showStory
    ? missing
      ? `missing:${missing.id}`
      : (current?.id ?? '')
    : ''
  if (key !== lastDialogue) {
    lastDialogue = key
    dialogue.dataset.anonymous = String(current?.id === 'desktop-message')
    speaker.textContent = current?.speaker ?? 'Zolom'
    const text = !showStory
      ? []
      : missing
        ? [
            `The ${labels.get(missing.id) ?? missing.id} is gone, so we can’t go on. Reset the floor to put it back.`,
          ]
        : (current?.text ?? [])
    lines.replaceChildren(
      ...text.map((value) => {
        const line = document.createElement('p')
        line.textContent = value
        return line
      }),
    )
    const label = missing ? 'Reset floor' : current?.action
    storyAction.hidden = !showStory || !label
    storyAction.textContent = label ?? ''
  }
  const ceiling = editor.hidden
    ? innerHeight
    : editor.getBoundingClientRect().top - 6
  const toolbarBounds = toolbar.getBoundingClientRect()
  place(dialogue, storyPoint, ceiling, toolbarBounds)
  const terminal =
    current?.id === 'find-server' &&
    engine.nearest('open-db-editor', serverAnchor())
  const prop =
    (current?.action && engine.nearest('inspect', current.anchor)) ||
    engine.nearest('inspect')
  const candidate = terminal || lift || prop
  const keyForAction = terminal ? 'server' : lift ? 'lift' : 'inspect'
  action = candidate ? { ...candidate, key: keyForAction } : undefined
  if (action) {
    const label = terminal
      ? 'Open DB Editor'
      : lift
        ? 'Open Lift Command'
        : `Inspect ${action.label || action.id}`
    if (worldAction.textContent !== label) worldAction.textContent = label
  }
  const point =
    action && editor.hidden && !waitingForLift
      ? visibleAnchor(action, 'bottom')
      : undefined
  place(
    worldAction,
    point && { x: point.x, y: point.y + 44 },
    ceiling,
    toolbarBounds,
  )
  if (!worldAction.hidden && !dialogue.hidden) {
    const button = worldAction.getBoundingClientRect()
    const bubble = dialogue.getBoundingClientRect()
    if (
      button.left < bubble.right &&
      button.right > bubble.left &&
      button.top < bubble.bottom + 10 &&
      button.bottom > bubble.top - 10
    ) {
      const below = bubble.bottom + 12
      const above = bubble.top - button.height - 12
      const top = overlayTop(button.left, button.right, toolbarBounds)
      worldAction.style.top = `${below + button.height <= ceiling - 8 ? below : Math.max(top, above)}px`
    }
  }
}

function controlsLocked() {
  return !ready || busy || progress.resetPending || recoveryRequired
}

function refreshControls() {
  const locked = controlsLocked()
  openButton.disabled = locked
  runButton.disabled = locked
  browseTable.disabled = locked
  storyAction.disabled = locked
  worldAction.disabled = locked
  resetButton.disabled = locked
  refreshSaveButtons()
}

function showEditor(prefill = false) {
  if (controlsLocked()) return
  if (prefill) sql.value = beat()?.sql ?? ''
  else if (!sql.value && !beat()?.liftRange) sql.value = beat()?.sql ?? ''
  const table = objectTable(action?.source)
  predictions.setContext(
    table && action
      ? {
          table: table.name,
          columns: table.columns.split(' '),
          key: table.key,
          values: {
            ...Object.fromEntries(
              Object.entries(table.choices).map(([column, choices]) => [
                column,
                choices.split(' '),
              ]),
            ),
            [table.key]: [sqlLiteral(action.id)],
          },
        }
      : undefined,
  )
  editor.hidden = false
  floorTitle.textContent = floorCatalog[floorId].title
  parameter.hidden = !beat()?.playerParameter
  parameter.textContent = `$1: ${playerName}`
  sql.focus()
}

function closeEditor() {
  editor.hidden = true
  inspector.hidden = true
  canvas.focus()
}

async function saveProgress(next: typeof progress) {
  await store.save(next)
  progress = next
}

async function complete(id: string) {
  if (!progress.completed.includes(id))
    await saveProgress({ ...progress, completed: [...progress.completed, id] })
}

async function enterSecondFloor() {
  const reply = await requestFloor({
    type: 'snapshot',
    saveId,
    floorId: secondFloor,
  })
  if (!reply.objects) throw new Error('Missing destination scene.')
  await complete('operate-lift')
  floorId = secondFloor
  show(reply.objects, floorCatalog[secondFloor].plan)
  sql.value = ''
  results.replaceChildren()
  queryStatus.textContent = ''
  status.textContent = floorCatalog[floorId].title
  closeEditor()
}

async function perform(task: () => Promise<void>, output = status) {
  if (controlsLocked()) return
  busy = true
  refreshControls()
  try {
    await task()
  } catch (error) {
    if (error instanceof FloorDisconnectedError) {
      recoveryRequired = true
      status.textContent = error.message
    }
    output.textContent = progress.resetPending
      ? 'Ground Floor reset pending. Reload to finish recovery.'
      : error instanceof Error
        ? error.message
        : String(error)
  } finally {
    busy = false
    refreshControls()
  }
}

storyAction.onclick = () => {
  if (missingAnchor()) {
    resetDialog.returnValue = ''
    resetDialog.showModal()
    return
  }
  void perform(async () => {
    const current = beat()
    if (current?.action) await complete(current.id)
    canvas.focus()
  })
}

function inspectQuery(query: string) {
  sql.value = query
  predictions.refresh()
  void perform(async () => {
    queryStatus.textContent = 'Reading…'
    results.replaceChildren()
    const reply = await request({
      type: 'run',
      sql: query,
      checkpoint: '',
      nearLift: false,
    })
    if (reply.query) showResult(results, reply.query)
    queryStatus.textContent = ''
  }, queryStatus)
}

worldAction.onclick = () => {
  const selected = action
  if (!selected || busy) return
  if (selected.key === 'lift') showEditor(true)
  if (selected.key === 'inspect') {
    const table = objectTable(selected.source)
    if (!table) return
    const { name, key } = table
    showEditor()
    objectSource.textContent = `${selected.label || selected.id} · ${name}`
    inspector.hidden = false
    parameter.hidden = true
    inspectQuery(
      `SELECT * FROM ${name} WHERE ${key} = ${sqlLiteral(selected.id)};`,
    )
    browseTable.onclick = () => inspectQuery(`SELECT * FROM ${name};`)
  }
  if (selected.key === 'server')
    void perform(async () => {
      await complete('find-server')
    }).then(() => {
      if (beat()?.id === 'inspect-database') showEditor(true)
    })
}

editor.onsubmit = (event) => {
  event.preventDefault()
  if (!sql.value.trim()) return
  void perform(async () => {
    queryStatus.textContent = 'Running…'
    const current = beat()
    const reply = await request({
      type: 'run',
      sql: sql.value,
      checkpoint: current?.id ?? '',
      nearLift: Boolean(engine.nearest('operate-lift', liftAnchor())),
    })
    if (reply.query) showResult(results, reply.query)
    if (reply.departed) {
      const delay = engine.closeLift()
      if (reply.objects) show(reply.objects)
      waitingForLift = true
      closeEditor()
      try {
        await new Promise((resolve) => setTimeout(resolve, delay))
        await enterSecondFloor()
      } catch (error) {
        recoveryRequired = true
        status.textContent =
          'Departure saved. Reload to continue to the next floor.'
        throw error
      } finally {
        waitingForLift = false
      }
    } else {
      if (reply.objects) show(reply.objects)
      if (reply.matched && current) {
        await complete(current.id)
        const next = beat()
        sql.value = next?.liftRange ? '' : (next?.sql ?? '')
        predictions.refresh()
        parameter.hidden = !next?.playerParameter
        if (next?.liftRange) closeEditor()
      }
    }
    if (reply.refreshFailed && !reply.departed) {
      recoveryRequired = true
      status.textContent = 'Write committed. Reload to refresh the floor.'
      queryStatus.textContent = status.textContent
    } else queryStatus.textContent = ''
  }, queryStatus)
}

const refreshSaveButtons = bindSaveButtons(
  element<HTMLButtonElement>('export-save'),
  element<HTMLButtonElement>('import-save'),
  element<HTMLInputElement>('import-file'),
  element<HTMLDialogElement>('import-dialog'),
  {
    saveId,
    locked: controlsLocked,
    prepare: async () => {
      await store.flush()
      return progress
    },
    release: () => store.close(),
    report: (message) => {
      status.textContent = message
    },
  },
)

openButton.onclick = () => showEditor()
closeButton.onclick = closeEditor
resetButton.onclick = () => {
  resetDialog.returnValue = ''
  resetDialog.showModal()
}
resetDialog.onclose = () => {
  if (resetDialog.returnValue !== 'reset') return
  void perform(async () => {
    await saveProgress({ ...progress, resetPending: true })
    const reply = await requestFloor({
      type: 'reset',
      saveId,
      floorId: groundFloor,
    })
    if (!reply.objects) throw new Error('Missing reset scene.')
    await saveProgress(emptyProgress())
    floorId = groundFloor
    engine.apply([])
    show(reply.objects, floorCatalog[groundFloor].plan)
    status.textContent = floorCatalog[groundFloor].title
    sql.value = ''
    queryStatus.textContent = ''
    results.replaceChildren()
    closeEditor()
  })
}

window.addEventListener(
  'keydown',
  (event) => {
    if (resetDialog.open) return
    if (!editor.hidden) {
      if (event.key === 'Escape') closeEditor()
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault()
        editor.requestSubmit()
      }
      return
    }
    if (
      !event.repeat &&
      (event.key === 'Enter' || event.key.toLowerCase() === 'f') &&
      document.activeElement === canvas &&
      !worldAction.hidden
    ) {
      event.preventDefault()
      worldAction.click()
      return
    }
    if (
      !event.repeat &&
      event.key.toLowerCase() === 'e' &&
      !(
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        (event.target instanceof HTMLElement && event.target.isContentEditable)
      )
    ) {
      event.preventDefault()
      showEditor(
        Boolean(
          beat()?.liftRange && engine.nearest('operate-lift', liftAnchor()),
        ),
      )
    }
  },
  { signal: listeners.signal },
)

try {
  store = await openProgress(saveId)
  progress = await store.read()
  checkpoints = await loadMissionGuidance(groundFloor)
  const [, initial] = await Promise.all([
    engine.ready,
    request({ type: progress.resetPending ? 'reset' : 'snapshot' }),
  ])
  if (progress.resetPending) await saveProgress(emptyProgress())
  if (initial.departed) await enterSecondFloor()
  else {
    if (!initial.objects) throw new Error('Missing Ground Floor scene.')
    show(initial.objects)
    status.textContent = 'Ground Floor'
  }
  ready = true
  refreshControls()
  canvas.focus()
} catch (error) {
  engine.destroy()
  status.textContent = error instanceof Error ? error.message : String(error)
}

if (import.meta.hot)
  import.meta.hot.dispose(() => {
    disposed = true
    listeners.abort()
    store?.close()
    engine.destroy()
  })
