import { parse } from 'libpg-query'

const relations = new Set([
  'world.objects',
  'world.scene_objects',
  'ground_floor.staff',
  'ground_floor.staff_placements',
  'ground_floor.props',
  'ground_floor.prop_placements',
  'ground_floor.desktops',
  'ground_floor.elevators',
  'ground_floor.desktop_placements',
  'ground_floor.elevator_placements',
  'ground_floor.pdus',
  'ground_floor.sectors',
  'ground_floor.devices',
  'ground_floor.device_power',
  'ground_floor.servers',
  'ground_floor.mains',
  'ground_floor.power_backups',
  'ground_floor.cooling_units',
  'ground_floor.cameras',
  'ground_floor.alarms',
  'ground_floor.backup_placements',
  'ground_floor.pdu_placements',
  'ground_floor.cooling_placements',
  'ground_floor.camera_placements',
  'ground_floor.alarm_placements',
  'ground_floor.server_temperature',
  'ground_floor.missions',
  'information_schema.columns',
  'information_schema.tables',
])
const expressions = new Set([
  'A_Const',
  'A_Expr',
  'A_Star',
  'Alias',
  'BoolExpr',
  'Boolean',
  'ColumnRef',
  'Float',
  'Integer',
  'JoinExpr',
  'List',
  'NullTest',
  'ParamRef',
  'RangeVar',
  'ResTarget',
  'SortBy',
  'String',
  'FuncCall',
])
const functions = new Set(['current_database', 'count', 'lower', 'upper'])
const operators = new Set([
  '=',
  '<>',
  '<',
  '<=',
  '>',
  '>=',
  '+',
  '-',
  '~~',
  '!~~',
  '~~*',
  '!~~*',
])
const statements = new Set([
  'SelectStmt',
  'InsertStmt',
  'UpdateStmt',
  'DeleteStmt',
])

function unavailable(): never {
  throw new Error('This SQL feature is not available on this floor.')
}

function names(value: unknown): string[] {
  if (!Array.isArray(value)) unavailable()
  return value.map((part) => part?.String?.sval ?? '')
}

function inspect(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false
  if (Array.isArray(value)) {
    return value.map(inspect).some(Boolean)
  }
  let playerParameter = false
  for (const [key, node] of Object.entries(value)) {
    if (
      [
        'intoClause',
        'withClause',
        'lockingClause',
        'returningList',
        'onConflictClause',
        'indirection',
      ].includes(key)
    )
      unavailable()
    if (/^[A-Z]/.test(key) && !expressions.has(key) && !statements.has(key))
      unavailable()
    if (
      (key === 'RangeVar' || key === 'relation') &&
      !relations.has(`${node.schemaname}.${node.relname}`)
    )
      unavailable()
    if (
      key === 'FuncCall' &&
      (!functions.has(names(node.funcname).join('.')) || node.over)
    )
      unavailable()
    if (key === 'A_Expr' && !operators.has(names(node.name).join('.')))
      unavailable()
    if (key === 'ParamRef') {
      if (node.number !== 1) unavailable()
      playerParameter = true
    }
    playerParameter = inspect(node) || playerParameter
  }
  return playerParameter
}

export async function playerStatement(sql: string) {
  if (typeof sql !== 'string' || sql.length > 8_000)
    throw new Error('SQL is too long.')
  const { stmts } = await parse(sql)
  if (stmts?.length !== 1) throw new Error('Run one statement at a time.')
  const { stmt, stmt_len: length } = stmts[0]
  if (!stmt) unavailable()
  const kind = Object.keys(stmt)[0]
  if (!statements.has(kind)) unavailable()
  const playerParameter = inspect(stmt)
  const text = length
    ? new TextDecoder().decode(new TextEncoder().encode(sql).slice(0, length))
    : sql
  return { text, playerParameter, write: kind !== 'SelectStmt' }
}
