import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  predictSql,
  type SqlContext,
} from '../../src/engine/sql-predictions.ts'

const lift: SqlContext = {
  focus: 'ground_floor.elevators',
  suggested: ['ground_floor.elevators', 'ground_floor.desktops'],
  tables: [
    {
      name: 'ground_floor.elevators',
      columns: ['elevator_id', 'door_state', 'current_floor'],
      key: 'elevator_id',
      values: {
        door_state: ["'open'", "'closed'"],
        elevator_id: ["'lift''s id'"],
      },
    },
    {
      name: 'ground_floor.desktops',
      columns: ['desktop_id', 'operator_name'],
      key: 'desktop_id',
      values: {},
    },
    { name: 'world.npcs', columns: ['id', 'name'], key: 'id', values: {} },
  ],
}

test('SQL predictions offer suggested tables and the columns of the named one', () => {
  assert.deepEqual(predictSql('SELECT * FROM ', lift).tokens, lift.suggested)
  assert.deepEqual(
    predictSql('SELECT * FROM ground_floor.desktops WHERE ', lift).tokens,
    ['desktop_id', 'operator_name'],
  )
  assert.deepEqual(predictSql('UPDATE world.npcs SET ', lift).tokens, ['name'])
  assert.deepEqual(
    predictSql('SELECT * FROM ground_floor.unknown WHERE ', lift).tokens,
    [],
  )
  assert.deepEqual(
    predictSql('SELECT ', { ...lift, focus: undefined }).tokens,
    ['*'],
  )
})

test('SQL predictions follow the clause and complete partial tokens', () => {
  assert.deepEqual(predictSql('up', lift), { tokens: ['UPDATE'], replace: 2 })
  assert.deepEqual(predictSql('SELECT * FR', lift), {
    tokens: ['FROM'],
    replace: 2,
  })
  assert.deepEqual(predictSql('SELECT * FROM ground_f', lift), {
    tokens: lift.suggested,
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
