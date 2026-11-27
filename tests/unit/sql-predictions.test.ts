import assert from 'node:assert/strict'
import { test } from 'node:test'
import { predictSql } from '../../src/engine/sql-predictions.ts'

const lift = {
  table: 'ground_floor.elevators',
  columns: ['elevator_id', 'door_state', 'current_floor'],
  key: 'elevator_id',
  values: { door_state: ["'open'", "'closed'"], elevator_id: ["'lift''s id'"] },
}

test('SQL predictions follow the clause and complete partial tokens', () => {
  assert.deepEqual(predictSql('up', lift), { tokens: ['UPDATE'], replace: 2 })
  assert.deepEqual(predictSql('SELECT * FR', lift), {
    tokens: ['FROM'],
    replace: 2,
  })
  assert.deepEqual(predictSql('SELECT * FROM ground_f', lift), {
    tokens: ['ground_floor.elevators'],
    replace: 8,
  })
  assert.ok(
    predictSql('UPDATE ground_floor.elevators SET ', lift).tokens.includes(
      'door_state',
    ),
  )
  assert.deepEqual(
    predictSql('UPDATE ground_floor.elevators SET door_state = ', lift).tokens,
    ["'open'", "'closed'"],
  )
  assert.deepEqual(
    predictSql(
      'SELECT * FROM ground_floor.elevators WHERE elevator_id = ',
      lift,
    ).tokens,
    ["'lift''s id'"],
  )
  assert.deepEqual(
    predictSql('UPDATE ground_floor.elevators SET ', lift).tokens,
    ['door_state', 'current_floor'],
  )
  assert.deepEqual(
    predictSql(
      'SELECT * FROM ground_floor.elevators WHERE door_state <> ',
      lift,
    ).tokens,
    ["'open'", "'closed'"],
  )
  assert.deepEqual(predictSql('SELECT 1;', lift).tokens, [])
})
