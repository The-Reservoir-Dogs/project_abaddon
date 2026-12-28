import type { SqlContext } from '../engine/sql-predictions.ts'

const placement = 'x y width height layer label solid cta_key'
const assetFields = 'label solid cta_key'
const assets =
  'player server server-rack chair console-terminal cooling-unit storage-tank generator reactor-core power-distribution-unit supply-crate wall-light-panel command-table command-chair light-tube crew-locker med-bed med-fridge cryo-tube crew-bed floor-grate holo-door-arch'

type FloorTable = {
  name: string
  key: string
  columns: string
  choices: Record<string, string>
}

const power = { power_state: "'on' 'off'" }

const propChoices = {
  kind: "'player' 'terminal' 'prop' 'sign'",
  solid: 'TRUE FALSE',
  cta_key: "NULL 'open-db-editor' 'inspect-prop'",
  asset_key: `NULL ${assets.split(' ').map(sqlLiteral).join(' ')}`,
}

export const objectTables = {
  objects: {
    name: 'world.objects',
    key: 'id',
    columns: `id kind ${placement} asset_key`,
    choices: propChoices,
  },
  props: {
    name: 'ground_floor.props',
    key: 'prop_id',
    columns: `prop_id kind ${assetFields} asset_key`,
    choices: propChoices,
  },
  staff: {
    name: 'ground_floor.staff',
    key: 'staff_id',
    columns: 'staff_id name job avatar behavior wander_radius speed',
    choices: { avatar: "'teal' 'amber' 'violet'", behavior: "'idle' 'wander'" },
  },
  desktops: {
    name: 'ground_floor.desktops',
    key: 'desktop_id',
    columns: `desktop_id operator_name mission_id ${assetFields}`,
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

export const arrivalTables: FloorTable[] = [objectTables.objects]

export const groundTables: FloorTable[] = [
  objectTables.elevators,
  objectTables.desktops,
  objectTables.staff,
  objectTables.props,
  {
    name: 'ground_floor.servers',
    key: 'server_id',
    columns: 'server_id aisle temperature_c workload',
    choices: { aisle: "'hot' 'cold'" },
  },
  {
    name: 'ground_floor.devices',
    key: 'device_id',
    columns: 'device_id label device_type sector_id power_state',
    choices: { device_type: "'server' 'camera' 'desktop' 'cooling'", ...power },
  },
  {
    name: 'ground_floor.sectors',
    key: 'sector_id',
    columns: 'sector_id pdu_id name power_state',
    choices: power,
  },
  {
    name: 'ground_floor.pdus',
    key: 'pdu_id',
    columns: 'pdu_id label power_state',
    choices: power,
  },
  {
    name: 'ground_floor.missions',
    key: 'mission_id',
    columns: 'mission_id title mission_type parent_mission_id',
    choices: { mission_type: "'main' 'sub'" },
  },
  {
    name: 'ground_floor.desktop_placements',
    key: 'desktop_id',
    columns: 'desktop_id x y width height layer',
    choices: {},
  },
  {
    name: 'ground_floor.elevator_placements',
    key: 'elevator_id',
    columns: 'elevator_id x y width height layer',
    choices: {},
  },
  {
    name: 'ground_floor.staff_placements',
    key: 'staff_id',
    columns: 'staff_id x y',
    choices: {},
  },
  {
    name: 'ground_floor.prop_placements',
    key: 'prop_id',
    columns: 'prop_id x y width height layer rotation',
    choices: { rotation: '0 45 90 135 180 225 270 315' },
  },
]

export function sqlLiteral(value: string) {
  return `'${value.replaceAll("'", "''")}'`
}

export function objectTable(source?: string) {
  return source && Object.hasOwn(objectTables, source)
    ? objectTables[source as keyof typeof objectTables]
    : undefined
}

export function sqlContext(
  floorTables: FloorTable[],
  object?: { source: string; id: string },
): SqlContext {
  const owner = objectTable(object?.source)
  const suggested = floorTables.map(({ name }) => name)
  return {
    focus: owner?.name,
    suggested: owner
      ? [owner.name, ...suggested.filter((name) => name !== owner.name)]
      : suggested,
    tables: floorTables.map(({ name, key, columns, choices }) => ({
      name,
      key,
      columns: columns.split(' '),
      values: {
        ...Object.fromEntries(
          Object.entries(choices).map(([column, values]) => [
            column,
            values.split(' '),
          ]),
        ),
        ...(object && name === owner?.name
          ? { [key]: [sqlLiteral(object.id)] }
          : {}),
      },
    })),
  }
}
