import { groundFloor } from '../floors/catalog.ts'
import { openPlayerSave, type PlayerSave } from '../db/player-save.ts'
import { activeSlot } from './save-transfer.ts'

export type Progress = PlayerSave

export const emptyProgress = (): Progress => ({
  version: 1,
  currentFloor: groundFloor,
  completed: [],
  resetPending: false,
  tutorials: [],
})

export function openProgress(saveId = activeSlot()) {
  return openPlayerSave(saveId, emptyProgress())
}
