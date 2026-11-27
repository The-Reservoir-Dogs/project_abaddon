import groundMigration from './ground-floor/001_ground_floor.sql?raw'
import groundSeed from './ground-floor/seed.sql?raw'

export const playerName = 'Riley'
export const groundFloor = 'ground-floor'
export const secondFloor = 'second-floor'
export const floorCatalog = {
  [groundFloor]: {
    title: 'Ground Floor',
    migration: groundMigration,
    seed: groundSeed,
  },
  [secondFloor]: {
    title: 'Second Floor',
    migration: '',
    seed: `INSERT INTO world.objects (id, kind, label, x, y, width, height, layer, asset_key)
      VALUES ('player', 'player', 'Player', 700, 190, 32, 40, 20, 'player'),
             ('arrival', 'sign', 'Second Floor', 630, 100, 120, 45, 10, NULL)`,
  },
}
