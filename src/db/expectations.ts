import type { QueryResult } from './protocol.ts'

export function matchesResult(
  actual: QueryResult,
  expected: QueryResult,
): boolean {
  if (!expected.rows.length || actual.rows.length !== expected.rows.length)
    return false
  const indexes = expected.columns.map((column) =>
    actual.columns.indexOf(column),
  )
  if (
    indexes.some(
      (index, i) =>
        index < 0 || index !== actual.columns.lastIndexOf(expected.columns[i]),
    )
  )
    return false
  const ordered = (rows: unknown[][]) =>
    rows.map((row) => JSON.stringify(row)).sort()
  const want = ordered(expected.rows)
  return ordered(
    actual.rows.map((row) => indexes.map((index) => row[index])),
  ).every((row, i) => row === want[i])
}

export function liftDeparted(
  before: Record<string, unknown>[],
  after: Record<string, unknown>[],
): boolean {
  const lift = before.find((row) => row.elevator_id === 'lift-01')
  if (
    lift?.door_state !== 'open' ||
    lift.current_floor !== 0 ||
    before.length !== after.length
  )
    return false
  return before.every((row, index) => {
    const expected =
      row === lift ? { ...row, door_state: 'closed', current_floor: 1 } : row
    return JSON.stringify(expected) === JSON.stringify(after[index])
  })
}
