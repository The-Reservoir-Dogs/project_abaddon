import {
  FloorDisconnectedError,
  loadMissionGuidance,
  requestFloor,
  type FloorCall,
} from './db/floor-client.ts'
import type { Guidance } from './db/gameplay.ts'
import type { SceneObject } from './engine/world.ts'
import { createCanvas } from './engine/canvas.ts'
import { promptLabels, type GamepadInput } from './engine/gamepad.ts'
import {
  floorCatalog,
  groundFloor,
  playerName,
  secondFloor,
} from './floors/catalog.ts'
import { openingCutscene } from './floors/ground-floor/cutscenes.ts'
import { nextTutorial, tutorials } from './floors/ground-floor/tutorials.ts'
import { objectTable, sqlContext, sqlLiteral } from './floors/sql-tables.ts'
import { moveEditorFocus, sqlTokens } from './ui/sql-tokens.ts'
import { emptyProgress, openProgress } from './game/progress.ts'
import { activeSlot, bindSaveButtons } from './game/save-transfer.ts'
import { createCutscene } from './ui/cutscene.ts'
import { createMinimap } from './ui/minimap.ts'
import { element, showResult } from './ui/overlays.ts'
import { createSpeech } from './ui/speech.ts'
import { createTutorial, showPrompts } from './ui/tutorial.ts'
import './ui/game.css'

const canvas = element<HTMLCanvasElement>('world')
const hud = element('hud')
const status = element('status')
const menu = element<HTMLDialogElement>('menu')
const floorName = element('floor-name')
const roomName = element('room-name')
const roomHint = element('room-hint')
const dialogue = element('dialogue')
const speaker = element('speaker')
const speech = createSpeech(element('lines'), element('call'))
const caller = element('caller')
const nextLabel = element('next-label')
const nextLine = element<HTMLButtonElement>('next-line')
const storyLabel = element('story-label')
const worldLabel = element('world-label')
const objective = element('objective')
const missionTitle = element('mission-title')
const objectiveText = element('objective-text')
const cutscene = createCutscene(
  element<HTMLDialogElement>('cutscene'),
  openingCutscene,
)
const minimapFrame = element('minimap')
const minimap = createMinimap(
  element<HTMLCanvasElement>('minimap-canvas'),
  element('compass'),
)
const inspectIcon = element('inspect-icon')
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
const replayButton = element<HTMLButtonElement>('replay-tutorials')
const skipTutorials = element<HTMLButtonElement>('tutorial-skip')
const resetDialog = element<HTMLDialogElement>('reset-dialog')
const queryStatus = element('query-status')
const results = element('results')
const parameter = element('parameter')
const floorTitle = element('floor-title')
const connection = element('connection')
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
let boarded = false
let action:
  { id: string; label: string; key: string; source: string } | undefined
let lastDialogue = ''
let lastLine = ''
let lineIndex = 0
let speaking = false
let disposed = false
let prompts = promptLabels()
let travel = { beat: '', x: 0, y: 0, yaw: 0, moved: false, turned: false }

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
const liftAnchor = () => guidanceAnchor('operate-lift')
const liftAway = () =>
  beat()?.liftRange &&
  scene.some(
    ({ id, attrs }) =>
      id === liftAnchor()?.id &&
      attrs &&
      'currentFloor' in attrs &&
      attrs.currentFloor !== 0,
  )
const serverAnchor = () => guidanceAnchor('inspect-database')
const request = (
  data:
    | Omit<Extract<FloorCall, { type: 'run' }>, 'saveId' | 'floorId'>
    | { type: 'snapshot' | 'reset' },
) => requestFloor({ ...data, floorId, saveId })
const closeButton = element<HTMLButtonElement>('close-editor')
let heldButtons: boolean[] = []
let stickTilted = false
const menuArrows: Partial<Record<string, readonly [number, number]>> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
}
const openDialog = () =>
  document.querySelector<HTMLDialogElement>('dialog:modal') ?? undefined
const gameplayActive = () =>
  ready &&
  !disposed &&
  !waitingForLift &&
  !boarded &&
  editor.hidden &&
  !openDialog()
const engine = (() => {
  try {
    return createCanvas(
      canvas,
      floorCatalog[groundFloor].plan,
      (pad) => {
        updateOverlays()
        updateGamepad(pad)
      },
      gameplayActive,
    )
  } catch (error) {
    status.dataset.error = 'true'
    status.textContent = error instanceof Error ? error.message : String(error)
    throw error
  }
})()

const tutorial = createTutorial(
  element<HTMLDialogElement>('tutorial'),
  (state) => nextTutorial(progress.tutorials, state),
  () => prompts,
  (id) => {
    const done = id ? [id] : tutorials.map((item) => item.id)
    progress = {
      ...progress,
      tutorials: [...new Set([...progress.tutorials, ...done])],
    }
    if (editor.hidden) canvas.focus()
    else sql.focus()
    void perform(() => store.save(progress))
  },
)

function usePrompts(pad?: GamepadInput) {
  const next = promptLabels(pad)
  if (next.interact === prompts.interact && next.menu === prompts.menu) return
  prompts = next
  showPrompts(prompts)
}

function updateTutorial(
  missing: boolean,
  beat: string | undefined,
  view: ReturnType<typeof engine.view>,
) {
  if (view && travel.beat !== (beat ?? ''))
    travel = {
      beat: beat ?? '',
      x: view.x,
      y: view.y,
      yaw: view.yaw,
      moved: false,
      turned: false,
    }
  if (view) {
    travel.moved ||= Math.hypot(view.x - travel.x, view.y - travel.y) > 40
    travel.turned ||= Math.abs(view.yaw - travel.yaw) > 0.3
  }
  const paused =
    controlsLocked() || waitingForLift || canvas.hidden || openDialog()
  tutorial.update(
    paused
      ? undefined
      : {
          beat,
          missing,
          speaking,
          editorOpen: !editor.hidden,
          inspecting: !editor.hidden && !inspector.hidden,
          atServer: action?.key === 'server' && !worldAction.hidden,
          hasResults: results.childElementCount > 0,
          atLift: action?.key === 'lift',
          explored: travel.moved && travel.turned,
          missionIconVisible:
            !inspectIcon.hidden && inspectIcon.dataset.required === 'true',
        },
  )
}

function dialogueChoice() {
  if (dialogue.hidden) return undefined
  return [nextLine, storyAction].find((button) => !button.hidden)
}

function interact() {
  const choice = dialogueChoice()
  if (choice && dialogue.dataset.focused === 'true') choice.click()
  else if (!worldAction.hidden) worldAction.click()
}

function updateGamepad(pad: GamepadInput | undefined) {
  const buttons = pad?.buttons.map((button) => button.pressed) ?? []
  const pressed = (index: number) =>
    Boolean(buttons[index] && !heldButtons[index])
  const [confirm, back, story, open, pause] = [0, 1, 2, 3, 9].map(pressed)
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
  if (buttons.some(Boolean) || pad?.axes.some((axis) => Math.abs(axis) > 0.5))
    usePrompts(pad)
  if (!ready || disposed) return
  if (cutscene.isOpen()) {
    if (back || pause) cutscene.close()
    else if (confirm) cutscene.advance()
    else {
      const push = Math.abs(pad?.axes[1] ?? 0) > 0.25 ? pad!.axes[1] : 0
      cutscene.scroll(push || Number(buttons[13]) - Number(buttons[12]))
    }
    return
  }
  const dialog = openDialog()
  const panel = dialog ?? (editor.hidden ? undefined : editor)
  if (panel) {
    if (back || (dialog ? dialog === menu && pause : open)) {
      if (dialog) dialog.close()
      else closeEditor()
    } else if (dx || dy) moveEditorFocus(panel, dx, dy)
    else if (
      confirm &&
      panel.contains(document.activeElement) &&
      document.activeElement instanceof HTMLButtonElement
    ) {
      document.activeElement.click()
    }
    return
  }
  if (pause) menu.showModal()
  else if (open) showEditor(action?.key === 'lift')
  else if (confirm) interact()
  else if (story) dialogueChoice()?.click()
}

function updateDialogue(
  missing: ReturnType<typeof missingAnchor>,
  current: Guidance | undefined,
) {
  const key =
    waitingForLift || cutscene.isOpen()
      ? ''
      : missing
        ? `missing:${missing.id}`
        : (current?.id ?? '')
  if (key !== lastDialogue) {
    lastDialogue = key
    lineIndex = 0
    lastLine = ''
  }
  const text = missing
    ? [
        `The ${labels.get(missing.id) ?? missing.id} is gone, so we can’t go on. Reset the floor to put it back.`,
      ]
    : (current?.text ?? [])
  const line = key ? (text[lineIndex] ?? '') : ''
  const lineKey = `${key}:${lineIndex}`
  if (lineKey !== lastLine) {
    lastLine = lineKey
    speaker.textContent = current?.speaker ?? 'Zolom'
    caller.textContent = speaker.textContent
    speech.say(line)
    dialogue.hidden = !line
    objective.hidden = !line
    objective.dataset.alert = String(Boolean(missing))
    minimapFrame.dataset.alert = String(Boolean(missing))
    missionTitle.textContent = (current ?? beat())?.mission ?? ''
    objectiveText.textContent = missing
      ? `${labels.get(missing.id) ?? missing.id} missing`
      : (current?.title ?? '')
  }
  speaking = speech.update(Boolean(openDialog()) && !tutorial.isOpen())
  const skipFocused = document.activeElement === nextLine
  const more = lineIndex < text.length - 1
  const label = missing ? 'Reset floor' : current?.action
  const nextText = speaking ? 'Skip' : 'Next'
  if (nextLabel.textContent !== nextText) nextLabel.textContent = nextText
  nextLine.hidden = !more && !speaking
  storyAction.hidden = !nextLine.hidden || !label
  if (storyLabel.textContent !== (label ?? ''))
    storyLabel.textContent = label ?? ''
  if (skipFocused && nextLine.hidden) {
    if (!storyAction.hidden) storyAction.focus()
    else if (editor.hidden) canvas.focus()
    else sql.focus()
  }
  return more || Boolean(label)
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
  const needsReply = updateDialogue(missing, current)
  const lift = current?.liftRange && engine.aboard(liftAnchor())
  const terminal =
    current?.id === 'find-server' &&
    engine.nearest('open-db-editor', serverAnchor())
  const candidate = terminal || lift || engine.nearest('inspect')
  const keyForAction = terminal ? 'server' : lift ? 'lift' : 'inspect'
  action = candidate ? { ...candidate, key: keyForAction } : undefined
  if (action) {
    const label = terminal
      ? 'Open DB Editor'
      : lift
        ? 'Open Lift Command'
        : `Inspect ${action.label || action.id}`
    if (worldLabel.textContent !== label) worldLabel.textContent = label
  }
  const waiting = needsReply && Boolean(dialogueChoice()) && !missing
  worldAction.hidden = !action || !editor.hidden || waitingForLift || waiting
  dialogue.dataset.focused = String(
    editor.hidden && (waiting || worldAction.hidden),
  )
  const view = engine.view()
  if (view && editor.hidden)
    minimap.draw(
      view,
      current && !waitingForLift ? engine.guide(current.anchor) : undefined,
    )
  const missionPoint =
    current && editor.hidden && !waitingForLift && !waiting
      ? engine.anchor(current.anchor)
      : undefined
  const point =
    missionPoint ??
    (action && !worldAction.hidden ? engine.anchor(action) : undefined)
  inspectIcon.hidden = !point
  inspectIcon.dataset.required = String(
    Boolean(
      missionPoint ||
      (current &&
        !waitingForLift &&
        action?.source === current.anchor.source &&
        action.id === current.anchor.id),
    ),
  )
  if (point)
    inspectIcon.style.transform = `translate(${point.x}px, ${Math.max(point.y, 48)}px)`
  updateTutorial(Boolean(missing), current?.id, view)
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
  connection.textContent = recoveryRequired ? 'Offline' : 'Connected'
  worldAction.disabled = locked
  resetButton.disabled = locked
  replayButton.disabled = locked
  skipTutorials.disabled = locked
  refreshSaveButtons()
}

function showEditor(prefill = false) {
  if (controlsLocked()) return
  if (prefill) sql.value = beat()?.sql ?? ''
  else if (!sql.value && !beat()?.liftRange) sql.value = beat()?.sql ?? ''
  predictions.setContext(sqlContext(floorCatalog[floorId].tables, action))
  editor.hidden = false
  hud.dataset.editor = 'open'
  floorTitle.textContent = floorCatalog[floorId].title
  parameter.hidden = !beat()?.playerParameter
  parameter.textContent = `$1: ${playerName}`
  sql.focus()
}

function showFloor() {
  floorName.textContent = floorCatalog[floorId].title
  status.textContent = ''
  delete status.dataset.error
}

function closeEditor() {
  editor.hidden = true
  delete hud.dataset.editor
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

function playOpening() {
  if (progress.completed.length || progress.resetPending) return
  canvas.hidden = true
  cutscene.play(() => {
    canvas.hidden = false
    canvas.focus()
    void perform(() => complete(openingCutscene.id))
  })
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
  showFloor()
  closeEditor()
}

async function perform(task: () => Promise<void>, output = status) {
  if (controlsLocked()) return
  busy = true
  delete output.dataset.error
  refreshControls()
  try {
    await task()
  } catch (error) {
    output.dataset.error = 'true'
    if (error instanceof FloorDisconnectedError) {
      recoveryRequired = true
      status.textContent = error.message
      status.dataset.error = 'true'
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
    if (editor.hidden) canvas.focus()
    else sql.focus()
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
      aboard: false,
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
    boarded = Boolean(engine.aboard(liftAnchor()))
    const reply = await request({
      type: 'run',
      sql: sql.value,
      checkpoint: current?.id ?? '',
      aboard: boarded,
    }).finally(() => {
      boarded = false
    })
    if (reply.query) showResult(results, reply.query)
    if (reply.departed) {
      const delay = engine.rideLift()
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
    } else
      queryStatus.textContent = liftAway()
        ? 'The lift left without you. Set current_floor to 0 to call it back.'
        : ''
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
      delete status.dataset.error
      status.textContent = message
    },
  },
)

openButton.onclick = () => showEditor()
element('open-menu').onclick = () => menu.showModal()
menu.addEventListener(
  'click',
  ({ target }) => {
    if (target instanceof HTMLButtonElement) menu.close()
  },
  true,
)
menu.onclose = () => canvas.focus()
menu.onpointermove = ({ target }) => {
  if (target instanceof HTMLButtonElement) target.focus()
}
nextLine.onclick = () => {
  if (!speech.finish()) lineIndex++
  if (editor.hidden) canvas.focus()
  else sql.focus()
}
new ResizeObserver(() =>
  hud.style.setProperty('--editor-height', `${editor.offsetHeight}px`),
).observe(editor)
closeButton.onclick = closeEditor
replayButton.onclick = () =>
  void perform(async () => {
    await saveProgress({ ...progress, tutorials: [] })
    status.textContent = 'Tutorials will show again as you reach each step.'
  })
resetButton.onclick = () => {
  resetDialog.returnValue = ''
  resetDialog.showModal()
}
resetDialog.onclose = () => {
  if (resetDialog.returnValue !== 'reset') {
    canvas.focus()
    return
  }
  void perform(async () => {
    await saveProgress({ ...progress, resetPending: true })
    const reply = await requestFloor({
      type: 'reset',
      saveId,
      floorId: groundFloor,
    })
    if (!reply.objects) throw new Error('Missing reset scene.')
    await saveProgress(emptyProgress())
    tutorial.cancel()
    floorId = groundFloor
    engine.apply([])
    show(reply.objects, floorCatalog[groundFloor].plan)
    showFloor()
    sql.value = ''
    queryStatus.textContent = ''
    results.replaceChildren()
    closeEditor()
  }).then(playOpening)
}

window.addEventListener(
  'keydown',
  (event) => {
    usePrompts()
    if (cutscene.isOpen()) return
    const dialog = openDialog()
    if (dialog) {
      if (tutorial.isOpen() && event.key.toLowerCase() === 'f') {
        event.preventDefault()
        if (!event.repeat) tutorial.advance()
        return
      }
      const direction = menuArrows[event.key]
      if (!direction) return
      event.preventDefault()
      moveEditorFocus(dialog, direction[0], direction[1])
      return
    }
    if (!editor.hidden) {
      if (event.key === 'Escape') closeEditor()
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault()
        editor.requestSubmit()
      }
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      menu.showModal()
      return
    }
    if (
      !event.repeat &&
      (event.key === 'Enter' || event.key.toLowerCase() === 'f') &&
      document.activeElement === canvas
    ) {
      event.preventDefault()
      interact()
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
      showEditor(Boolean(beat()?.liftRange && engine.aboard(liftAnchor())))
    }
  },
  { signal: listeners.signal },
)

document.addEventListener(
  'pointerlockchange',
  () => {
    if (!document.pointerLockElement && gameplayActive()) menu.showModal()
  },
  { signal: listeners.signal },
)

window.addEventListener('pointerdown', () => usePrompts(), {
  signal: listeners.signal,
})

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
    showFloor()
  }
  ready = true
  refreshControls()
  canvas.focus()
  playOpening()
} catch (error) {
  engine.destroy()
  status.dataset.error = 'true'
  status.textContent = error instanceof Error ? error.message : String(error)
}

if (import.meta.hot)
  import.meta.hot.dispose(() => {
    disposed = true
    listeners.abort()
    store?.close()
    engine.destroy()
  })
