import groundMigration from './ground-floor/001_ground_floor.sql?raw'
import groundSeed from './ground-floor/seed.sql?raw'
import { groundPlan } from './ground-floor/plan.ts'
import { arrivalTables, groundTables } from './sql-tables.ts'
import type { FloorPlan } from '../engine/floor-plan.ts'

const arrivalPlan: FloorPlan = {
  rooms: [
    {
      label: 'Floor 1',
      x: 448,
      y: 64,
      width: 512,
      height: 384,
      color: 0x344453,
      accent: 0x63dce2,
    },
  ],
  bulkheads: [
    { axis: 'x', x: 448, y: 64, end: 960 },
    { axis: 'x', x: 448, y: 448, end: 960 },
    { axis: 'y', x: 448, y: 64, end: 448 },
    { axis: 'y', x: 960, y: 64, end: 448 },
  ],
}

export const playerName = 'Riley'
export const groundFloor = 'ground-floor'
export const secondFloor = 'second-floor'
export const floorCatalog = {
  [groundFloor]: {
    title: 'Ground Floor',
    migration: groundMigration,
    seed: groundSeed,
    plan: groundPlan,
    tables: groundTables,
  },
  [secondFloor]: {
    title: 'Floor 1',
    migration: '',
    plan: arrivalPlan,
    tables: arrivalTables,
    seed: `INSERT INTO world.objects (id, kind, label, x, y, width, height, layer, asset_key)
      VALUES ('player', 'player', 'Player', 700, 190, 32, 40, 20, 'player'),
             ('sign1', 'sign', 'Floor 1', 630, 100, 120, 45, 10, NULL)`,
  },
}
