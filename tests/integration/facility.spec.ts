import { expect, test } from '@playwright/test'

test('facility updates reach the scene, servers and alarms', async ({
  page,
}) => {
  test.setTimeout(180_000)
  await page.route('**/facility-test', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  )
  await page.goto('./facility-test')
  const outcome = await page.evaluate(async () => {
    const path = '/src/db/floor-client.ts'
    const { requestFloor } = (await import(
      path
    )) as typeof import('../../src/db/floor-client.ts')
    const target = { saveId: 'facility', floorId: 'ground-floor' }
    const run = async (sql: string) => {
      const { objects } = await requestFloor({
        type: 'run',
        ...target,
        sql,
        checkpoint: '',
        aboard: false,
      })
      return Object.fromEntries(
        (objects ?? []).map(({ id, attrs }) => [
          id,
          attrs as Record<string, unknown> | null,
        ]),
      )
    }
    const refused = (sql: string) =>
      run(sql).then(
        () => '',
        (error: Error) => error.message,
      )
    const start = await requestFloor({ type: 'snapshot', ...target })
    const placed = (start.objects ?? [])
      .filter(({ source }) =>
        [
          'cooling_units',
          'power_backups',
          'pdus',
          'cameras',
          'alarms',
        ].includes(source),
      )
      .map(({ id, solid }) => `${id}:${solid}`)
      .sort()
    const slow = await run(
      "UPDATE ground_floor.cooling_units SET fan_rpm = 0 WHERE unit_id = 'cool1'",
    )
    const cooled = await run(
      "UPDATE ground_floor.cooling_units SET fan_rpm = 1200 WHERE unit_id = 'cool1'",
    )
    const silenced = await run(
      "UPDATE ground_floor.alarms SET status = 'normal' WHERE alarm_id = 'alarm2'",
    )
    const forced = await refused(
      "UPDATE ground_floor.alarms SET status = 'triggered' WHERE alarm_id = 'alarm2'",
    )
    const turned = await run(
      "UPDATE ground_floor.cameras SET angle = 10 WHERE camera_id = 'cam1'",
    )
    const blind = await run(
      "UPDATE ground_floor.devices SET power_state = 'off' WHERE device_id = 'cam1'",
    )
    const cut = await run("UPDATE ground_floor.mains SET state = 'cut'")
    const dark = await run(
      "UPDATE ground_floor.power_backups SET fuel_percent = 0, state = 'fault'",
    )
    const live = await run("UPDATE ground_floor.mains SET state = 'live'")
    const { objects: reset } = await requestFloor({ type: 'reset', ...target })
    return {
      placed,
      slow: [slow.cool1?.fanRpm, slow.rack6, slow.alarm2?.status],
      cooled: [cooled.rack6?.temperatureC, cooled.alarm2?.status],
      silenced: silenced.alarm2?.status,
      forced,
      turned: turned.cam1?.angle,
      blind: [blind.cam1?.powerState, blind.alarm1?.status],
      cut: [cut.backup1?.state, cut.pdu1?.powerState, cut.alarm3?.status],
      dark: [
        dark.backup1?.state,
        dark.pdu1?.powerState,
        dark.rack1?.powerState,
        dark.alarm3?.status,
      ],
      live: [live.backup1?.state, live.pdu1?.powerState],
      reset: JSON.stringify(reset) === JSON.stringify(start.objects),
    }
  })
  expect(outcome).toEqual({
    placed: [
      'alarm1:false',
      'alarm2:false',
      'alarm3:false',
      'backup1:true',
      'cam1:false',
      'cam2:false',
      'cam3:false',
      'cam4:false',
      'cool1:true',
      'pdu1:true',
    ],
    slow: [
      0,
      { temperatureC: 61, workload: 80, aisle: 'hot', powerState: 'on' },
      'triggered',
    ],
    cooled: [41, 'triggered'],
    silenced: 'normal',
    forced:
      'Alarms are set off by the floor. You can only reset them to normal.',
    turned: 10,
    blind: ['off', 'triggered'],
    cut: ['running', 'on', 'normal'],
    dark: ['fault', 'off', 'off', 'triggered'],
    live: ['fault', 'on'],
    reset: true,
  })
})

test('existing saves gain facility devices without losing edits', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await page.route('**/facility-test', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  )
  await page.goto('./facility-test')
  const outcome = await page.evaluate(async () => {
    const paths = [
      '/src/db/floor-store.ts',
      '/tests/integration/ground-floor-v24.ts',
      '/src/db/save-file.ts',
    ]
    const [{ openFloorStore }, { openVersionTwentyFour }, saves] =
      (await Promise.all(paths.map((path) => import(path)))) as [
        typeof import('../../src/db/floor-store.ts'),
        typeof import('./ground-floor-v24.ts'),
        typeof import('../../src/db/save-file.ts'),
      ]
    const previous = await openVersionTwentyFour('facility-old')
    await previous.exec(`UPDATE ground_floor.servers SET temperature_c = 30 WHERE server_id = 'rack6';
      DELETE FROM ground_floor.sectors WHERE sector_id = 'sector3'`)
    await previous.close()
    const db = await openFloorStore('facility-old', 'ground-floor')
    try {
      const { rows } = await db.query<{ id: string }>(
        `SELECT id FROM world.scene_objects
         WHERE source IN ('cooling_units', 'power_backups', 'pdus', 'cameras', 'alarms') ORDER BY id`,
      )
      const lift = await db.query(
        'SELECT x, y, width, height FROM ground_floor.elevator_placements',
      )
      await db.exec(
        "UPDATE ground_floor.cooling_units SET fan_rpm = 0; UPDATE ground_floor.servers SET temperature_c = 44; UPDATE ground_floor.alarms SET status = 'normal'",
      )
      const before = await saves.dumpFloor(db, 'ground-floor')
      await saves.restoreFloor(db, before)
      const after = await saves.dumpFloor(db, 'ground-floor')
      return {
        ids: rows.map(({ id }) => id),
        lift: lift.rows,
        rack: before.tables['ground_floor.servers'].find(
          ({ server_id }) => server_id === 'rack6',
        )?.temperature_c,
        roundTrip: JSON.stringify(after) === JSON.stringify(before),
      }
    } finally {
      await db.close()
    }
  })
  expect(outcome).toEqual({
    ids: ['alarm1', 'alarm2', 'backup1', 'cam1', 'cam2', 'cool1', 'pdu1'],
    lift: [{ x: 1240, y: 184, width: 152, height: 128 }],
    rack: 44,
    roundTrip: true,
  })
})

test('inserted causes set off alarms', async ({ page }) => {
  test.setTimeout(90_000)
  await page.route('**/facility-test', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  )
  await page.goto('./facility-test')
  const outcome = await page.evaluate(async () => {
    const path = '/src/db/floor-store.ts'
    const { openFloorStore } = (await import(
      path
    )) as typeof import('../../src/db/floor-store.ts')
    const db = await openFloorStore('facility-inserts', 'ground-floor')
    const alarms = async () =>
      (
        await db.query<{ status: string }>(
          'SELECT status FROM ground_floor.alarms ORDER BY alarm_id',
        )
      ).rows.map(({ status }) => status)
    try {
      await db.exec('DELETE FROM ground_floor.mains')
      const before = await alarms()
      await db.exec("INSERT INTO ground_floor.mains (state) VALUES ('cut')")
      const cut = await alarms()
      await db.exec(`UPDATE ground_floor.mains SET state = 'live';
        INSERT INTO ground_floor.devices (device_id, label, device_type, sector_id)
          VALUES ('hot1', 'Hot Server', 'server', 'sector2');
        INSERT INTO ground_floor.alarms (label, trigger_type, device_id)
          VALUES ('Hot Alarm', 'overheat', 'hot1');
        INSERT INTO ground_floor.servers (server_id, temperature_c, workload)
          VALUES ('hot1', 60, 10)`)
      return { before, cut, hot: (await alarms())[3] }
    } finally {
      await db.close()
    }
  })
  expect(outcome).toEqual({
    before: ['normal', 'normal', 'normal'],
    cut: ['triggered', 'normal', 'triggered'],
    hot: 'triggered',
  })
})

test('upgrades keep player devices, wiring and placements that clash', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await page.route('**/facility-test', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  )
  await page.goto('./facility-test')
  const outcome = await page.evaluate(async () => {
    const paths = [
      '/src/db/floor-store.ts',
      '/tests/integration/ground-floor-v24.ts',
    ]
    const [{ openFloorStore }, { openVersionTwentyFour }] = (await Promise.all(
      paths.map((path) => import(path)),
    )) as [
      typeof import('../../src/db/floor-store.ts'),
      typeof import('./ground-floor-v24.ts'),
    ]
    const previous = await openVersionTwentyFour('facility-clash')
    await previous.exec(`INSERT INTO ground_floor.devices (device_id, label, device_type, sector_id)
        VALUES ('cool1', 'Mine', 'server', 'sector2'), ('cam1', 'Mine', 'camera', 'sector2');
      UPDATE ground_floor.pdus SET pdu_id = 'pdu9';
      INSERT INTO ground_floor.pdus (pdu_id, label) VALUES ('pdu1', 'Spare');
      UPDATE world.objects SET x = 1050, y = 870 WHERE id = 'rack1';
      UPDATE world.objects SET x = 1300, y = 200 WHERE id = 'board1'`)
    await previous.close()
    const db = await openFloorStore('facility-clash', 'ground-floor')
    const read = async (sql: string) =>
      (await db.query<{ value: string }>(sql)).rows.map(({ value }) => value)
    try {
      return {
        mine: await read(
          "SELECT device_id || ':' || device_type || ':' || sector_id AS value FROM ground_floor.devices WHERE label = 'Mine' ORDER BY 1",
        ),
        cooling: await read(
          'SELECT unit_id AS value FROM ground_floor.cooling_placements',
        ),
        cameras: await read(
          'SELECT camera_id AS value FROM ground_floor.camera_placements ORDER BY 1',
        ),
        watched: await read(
          "SELECT device_id AS value FROM ground_floor.alarms WHERE alarm_id = 'alarm1'",
        ),
        pdus: await read(
          'SELECT pdu_id AS value FROM ground_floor.pdu_placements',
        ),
        backups: await read(
          'SELECT backup_id AS value FROM ground_floor.power_backups',
        ),
        placedBackups: await read(
          'SELECT backup_id AS value FROM ground_floor.backup_placements',
        ),
        lift: await read(
          "SELECT x || ',' || y AS value FROM ground_floor.elevator_placements",
        ),
      }
    } finally {
      await db.close()
    }
  })
  expect(outcome).toEqual({
    mine: ['cam1:camera:sector2', 'cool1:server:sector2'],
    cooling: ['cool2'],
    cameras: ['cam2', 'cam3', 'cam4', 'cam5'],
    watched: ['cam2'],
    pdus: ['pdu9'],
    backups: ['backup1'],
    placedBackups: [],
    lift: ['1288,680'],
  })
})

test('the larger lift moves a player standing in its walls into the cabin', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await page.route('**/facility-test', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  )
  await page.goto('./facility-test')
  const placements = await page.evaluate(async () => {
    const paths = [
      '/src/db/floor-store.ts',
      '/tests/integration/ground-floor-v24.ts',
    ]
    const [{ openFloorStore }, { openVersionTwentyFour }] = (await Promise.all(
      paths.map((path) => import(path)),
    )) as [
      typeof import('../../src/db/floor-store.ts'),
      typeof import('./ground-floor-v24.ts'),
    ]
    const found = []
    for (const [saveId, y] of [
      ['lift-occupied', 264],
      ['lift-clear', 400],
    ] as const) {
      const previous = await openVersionTwentyFour(saveId)
      await previous.query(
        "UPDATE world.objects SET x = 1244, y = $1 WHERE id = 'player'",
        [y],
      )
      await previous.close()
      const db = await openFloorStore(saveId, 'ground-floor')
      try {
        const { rows } = await db.query(
          `SELECT player.x, player.y, lift.width AS lift_width
           FROM ground_floor.prop_placements AS player, ground_floor.elevator_placements AS lift
           WHERE player.prop_id = 'player' AND lift.elevator_id = 'lift1'`,
        )
        found.push(rows[0])
      } finally {
        await db.close()
      }
    }
    return found
  })
  expect(placements).toEqual([
    { x: 1300, y: 232, lift_width: 152 },
    { x: 1244, y: 400, lift_width: 152 },
  ])
})
