const placement = 'x y width height layer label solid cta_key'
const assetFields = 'label solid cta_key'
const assets =
  'player server-rack lockers crate chair bench plant vending cooler sofa meeting-table board server coffee-table stool battery kiosk barrier med-pod bunk reactor air-handler coolant-pump scanner-gantry'

// shortcut: hints mirror current migrations; derive them from schema metadata if tables start changing at runtime.
export const objectTables = {
  objects: {
    name: 'world.objects',
    key: 'id',
    columns: `id kind ${placement} asset_key`,
    choices: {
      kind: "'player' 'terminal' 'prop' 'sign'",
      solid: 'TRUE FALSE',
      cta_key: "NULL 'open-db-editor' 'inspect-prop'",
      asset_key: `NULL ${assets.split(' ').map(sqlLiteral).join(' ')}`,
    },
  },
  npcs: {
    name: 'world.npcs',
    key: 'id',
    columns: 'id name job x y avatar behavior wander_radius speed',
    choices: { avatar: "'teal' 'amber' 'violet'", behavior: "'idle' 'wander'" },
  },
  desktops: {
    name: 'ground_floor.desktops',
    key: 'desktop_id',
    columns: `desktop_id operator_name ${assetFields}`,
    choices: { solid: 'TRUE FALSE', cta_key: "NULL 'desktop-contact'" },
  },
  elevators: {
    name: 'ground_floor.elevators',
    key: 'elevator_id',
    columns: `elevator_id door_state current_floor ${assetFields}`,
    choices: {
      door_state: "'open' 'closed'",
      current_floor: '0 1 2 3 4 5',
      solid: 'TRUE FALSE',
      cta_key: "NULL 'operate-lift'",
    },
  },
}

export function sqlLiteral(value: string) {
  return `'${value.replaceAll("'", "''")}'`
}

export function objectTable(source?: string) {
  return source && Object.hasOwn(objectTables, source)
    ? objectTables[source as keyof typeof objectTables]
    : undefined
}
