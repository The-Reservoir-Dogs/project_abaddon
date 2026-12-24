import { groundFloor } from '../floors/catalog.ts'
import { openPlayerSave, type PlayerSave } from '../db/player-save.ts'

export type Progress = PlayerSave

export const emptyProgress = (): Progress => ({
  version: 1,
  currentFloor: groundFloor,
  completed: [],
  resetPending: false,
})

export function openProgress(saveId = 'default') {
  return openPlayerSave(saveId, emptyProgress())
}
