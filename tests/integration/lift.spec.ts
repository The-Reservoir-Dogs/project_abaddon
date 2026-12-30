import { expect, test } from '@playwright/test'

test('a passenger cannot walk out while the lift command is running', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await page.route('**/lift-setup', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  )
  await page.goto('./lift-setup')
  await page.evaluate(async () => {
    const paths = [
      '/src/db/floor-client.ts',
      '/src/game/progress.ts',
      '/src/floors/ground-floor/tutorials.ts',
    ]
    const [
      { requestFloor, loadMissionGuidance },
      { openProgress },
      { tutorials },
    ] = (await Promise.all(paths.map((path) => import(path)))) as [
      typeof import('../../src/db/floor-client.ts'),
      typeof import('../../src/game/progress.ts'),
      typeof import('../../src/floors/ground-floor/tutorials.ts'),
    ]
    await requestFloor({
      type: 'run',
      saveId: 'default',
      floorId: 'ground-floor',
      checkpoint: '',
      aboard: false,
      sql: "UPDATE ground_floor.prop_placements SET x = 1300, y = 232 WHERE prop_id = 'player'",
    })
    const steps = await loadMissionGuidance('ground-floor')
    const store = await openProgress('default')
    await store.save({
      ...(await store.read()),
      completed: [
        'cutscene-the-revelation',
        ...steps.map(({ id }) => id).filter((id) => id !== 'operate-lift'),
      ],
      tutorials: tutorials.map(({ id }) => id),
    })
    await store.close()
  })
  await page.goto('./')
  const command = page.getByRole('button', { name: 'Open Lift Command' })
  await command.click({ timeout: 30_000 })
  await page.evaluate(() => {
    const post = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (message: unknown) {
      const send = () => Reflect.apply(post, this, [message])
      if ((message as { type: string }).type !== 'run') return send()
      Object.assign(window, { releaseLift: send })
    }
  })
  await page.getByRole('button', { name: 'Run SQL' }).click()
  await page.waitForFunction(() => 'releaseLift' in window)
  await page.keyboard.press('Escape')
  await page.keyboard.down('s')
  await page.waitForTimeout(2_500)
  await page.keyboard.up('s')
  await expect(command).toBeVisible()
  await page.evaluate(() =>
    (window as unknown as { releaseLift: () => void }).releaseLift(),
  )
  await expect(
    page.getByRole('status').filter({ hasText: 'Floor 1' }),
  ).toBeVisible({ timeout: 30_000 })
})
