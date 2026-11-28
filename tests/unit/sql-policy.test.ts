import assert from 'node:assert/strict'
import { test } from 'node:test'
import { playerStatement } from '../../src/db/sql-policy.ts'

test('accepts a single lesson read or world edit', async () => {
  assert.equal(
    (
      await playerStatement(
        'SELECT current_database(), id FROM world.objects; -- note',
      )
    ).write,
    false,
  )
  assert.equal(
    (
      await playerStatement(
        "UPDATE world.objects SET label = 'Break room' WHERE id = 'sign'",
      )
    ).write,
    true,
  )
})

test('rejects unsupported relations, functions, and statement shapes', async () => {
  for (const sql of [
    'SELECT * FROM abaddon_internal.schema_migrations',
    'SELECT pg_sleep(60)',
    'SELECT * INTO scratch FROM world.objects',
    'SELECT 1; SELECT 2',
    'WITH edited AS (DELETE FROM world.objects RETURNING id) SELECT * FROM edited',
  ])
    await assert.rejects(playerStatement(sql), /not available|one statement/)
})
