import type { RunnerReply, RunnerRequest } from '../db/protocol.ts'
import { openPlayerSave, type PlayerSave } from '../db/player-save.ts'
import {
  decodeSaveFile,
  encodeSaveFile,
  saveFormat,
  saveFormatVersion,
  type FloorState,
} from '../db/save-file.ts'

const slotsKey = 'abaddon-save-slots'
const activeKey = 'abaddon-active-save'
const defaultSlot = 'default'
const validId = /^[a-z0-9][a-z0-9-]{0,63}$/

type Slot = { id: string; ready: boolean }

function readSlots(): Slot[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(slotsKey) ?? '[]')
    return Array.isArray(value)
      ? value.filter(
          (slot): slot is Slot =>
            typeof slot?.id === 'string' &&
            validId.test(slot.id) &&
            typeof slot.ready === 'boolean',
        )
      : []
  } catch {
    return []
  }
}

function writeSlots(slots: Slot[]) {
  localStorage.setItem(slotsKey, JSON.stringify(slots))
}

export function activeSlot() {
  const id = localStorage.getItem(activeKey)
  if (!id || !validId.test(id)) return defaultSlot
  if (id === defaultSlot) return id
  return readSlots().some((slot) => slot.id === id && slot.ready)
    ? id
    : defaultSlot
}

async function talk(request: RunnerRequest) {
  const worker = new Worker(new URL('../db/sql.worker.ts', import.meta.url), {
    type: 'module',
  })
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await new Promise<RunnerReply>((resolve, reject) => {
      const lost = () => reject(new Error('Save worker disconnected.'))
      timer = setTimeout(lost, 60_000)
      worker.onerror = lost
      worker.onmessageerror = lost
      worker.onmessage = ({ data }: MessageEvent<RunnerReply>) => {
        if (data?.type === 'error') reject(new Error(String(data.message)))
        else resolve(data)
      }
      worker.postMessage(request)
    })
  } finally {
    clearTimeout(timer)
    worker.terminate()
  }
}

export async function exportSave(
  saveId: string,
  progress: PlayerSave,
  now = new Date(),
) {
  const reply = await talk({ type: 'export', saveId })
  if (reply.type !== 'export' || !Array.isArray(reply.floors))
    throw new Error('Export failed.')
  return encodeSaveFile({
    format: saveFormat,
    version: saveFormatVersion,
    exportedAt: now.toISOString(),
    progress,
    floors: reply.floors,
  })
}

async function deleteSlotData(slotId: string) {
  const prefix = `abaddon/${slotId}/`
  const names = (await indexedDB.databases())
    .map((db) => db.name ?? '')
    .filter((name) => name.includes(prefix))
  await Promise.all(
    names.map(
      (name) =>
        new Promise<void>((resolve) => {
          const request = indexedDB.deleteDatabase(name)
          request.onsuccess = () => resolve()
          request.onerror = () => resolve()
          request.onblocked = () => resolve()
        }),
    ),
  )
}

function newSlotId() {
  return `import-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

async function importFloors(slotId: string, floors: FloorState[]) {
  const reply = await talk({ type: 'import', saveId: slotId, floors })
  if (reply.type !== 'imported') throw new Error('Import failed.')
}

async function importProgress(slotId: string, progress: PlayerSave) {
  const store = await openPlayerSave(slotId, progress)
  try {
    await store.save(progress)
    const saved = await store.read()
    if (JSON.stringify(saved) !== JSON.stringify(progress))
      throw new Error('Imported progress could not be verified.')
  } finally {
    await store.close()
  }
}

export async function importSave(
  text: string,
  options: { replace?: string } = {},
) {
  const save = decodeSaveFile(text)
  const slotId = newSlotId()
  writeSlots([
    ...readSlots().filter((slot) => slot.id !== slotId),
    { id: slotId, ready: false },
  ])
  try {
    await importFloors(slotId, save.floors)
    await importProgress(slotId, save.progress)
  } catch (error) {
    writeSlots(readSlots().filter((slot) => slot.id !== slotId))
    await deleteSlotData(slotId)
    throw error
  }
  writeSlots(
    readSlots().map((slot) =>
      slot.id === slotId ? { ...slot, ready: true } : slot,
    ),
  )
  localStorage.setItem(activeKey, slotId)
  const replaced = options.replace
  if (replaced && replaced !== slotId) {
    writeSlots(readSlots().filter((slot) => slot.id !== replaced))
    void deleteSlotData(replaced)
  }
  return slotId
}

export function downloadSave(text: string, now = new Date()) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/sql' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `abaddon-save-${now.toISOString().slice(0, 19).replaceAll(':', '-')}.sql`
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1_000)
}

export type SaveControls = {
  saveId: string
  locked: () => boolean
  prepare: () => Promise<PlayerSave>
  release: () => Promise<void>
  report: (message: string) => void
}

export function bindSaveButtons(
  exportButton: HTMLButtonElement,
  importButton: HTMLButtonElement,
  input: HTMLInputElement,
  dialog: HTMLDialogElement,
  controls: SaveControls,
) {
  let working = false
  let chosen: File | undefined
  const refresh = () => {
    exportButton.disabled = working || controls.locked()
    importButton.disabled = working || controls.locked()
  }
  const run = async (task: () => Promise<void>) => {
    if (working || controls.locked()) return
    working = true
    refresh()
    try {
      await task()
    } catch (error) {
      controls.report(error instanceof Error ? error.message : String(error))
    } finally {
      working = false
      refresh()
    }
  }
  exportButton.onclick = () =>
    void run(async () => {
      const progress = await controls.prepare()
      const now = new Date()
      downloadSave(await exportSave(controls.saveId, progress, now), now)
      controls.report('Save exported.')
    })
  importButton.onclick = () => {
    if (working || controls.locked()) return
    input.value = ''
    input.click()
  }
  input.onchange = () => {
    chosen = input.files?.[0]
    if (!chosen) return
    dialog.returnValue = ''
    dialog.showModal()
  }
  dialog.onclose = () => {
    const file = chosen
    chosen = undefined
    if (!file || !['new', 'replace'].includes(dialog.returnValue)) return
    const replace =
      dialog.returnValue === 'replace' &&
      confirm(
        'Replace the current save? Its progress and floor edits will be erased.',
      )
    if (dialog.returnValue === 'replace' && !replace) return
    void run(async () => {
      const text = await file.text()
      await controls.prepare()
      await importSave(text, replace ? { replace: controls.saveId } : {})
      controls.report('Save imported. Loading...')
      await controls.release()
      location.reload()
    })
  }
  return refresh
}
