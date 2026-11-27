import { expect, test } from '@playwright/test'

test('Ground Floor fills the viewport and the desktop contact survives reload', async ({
  page,
}) => {
  await page.goto('/')
  const canvas = page.getByRole('img', { name: 'Game world' })
  await expect(canvas).toBeVisible()
  const box = await canvas.boundingBox()
  expect(box).toMatchObject({ x: 0, y: 0, ...page.viewportSize() })
  await expect(page.getByRole('region', { name: 'Anonymous' })).toBeVisible({
    timeout: 15_000,
  })
  await expect(
    page.getByRole('button', { name: 'Inspect Intake Desk' }),
  ).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(
    page.getByText('Intake Desk · ground_floor.desktops'),
  ).toBeVisible()
  await expect(
    page.getByRole('cell', { name: 'Riley', exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Browse table' }).click()
  await expect(page.getByRole('cell', { name: 'Dispatch Desk' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'SQL' })).toHaveValue(
    'SELECT * FROM ground_floor.desktops;',
  )
  await page.getByRole('button', { name: 'Close editor' }).click()
  await page.getByRole('button', { name: 'Run', exact: true }).click()
  const zolom = page.getByRole('region', { name: 'Zolom' })
  await expect(zolom).toBeVisible()
  const bubble = (await zolom.boundingBox())!
  const inspect = (await page
    .getByRole('button', { name: 'Inspect Intake Desk' })
    .boundingBox())!
  expect(
    inspect.y >= bubble.y + bubble.height ||
      inspect.y + inspect.height <= bubble.y,
  ).toBe(true)
  await page.getByRole('button', { name: 'Help Zolom' }).click()
  const nextLine = page.getByText('Can you find any server', { exact: false })
  await expect(nextLine).toBeVisible()
  await page.reload()
  await expect(nextLine).toBeVisible()
  await page.keyboard.press('e')
  await expect(page.getByRole('textbox', { name: 'SQL' })).toBeFocused()
  await page.keyboard.type('e')
  await expect(page.getByRole('textbox', { name: 'SQL' })).toHaveValue('e')
  await page.getByRole('button', { name: 'Close editor' }).click()
  await expect(canvas).toBeFocused()
})

test('Reset Ground Floor is available after departure and returns to the opening', async ({
  page,
}) => {
  test.skip(
    Boolean(process.env.PREVIEW),
    'Seeds departure through the dev-only worker module',
  )
  test.setTimeout(60_000)
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Anonymous' })).toBeVisible({
    timeout: 15_000,
  })
  await page.evaluate(async () => {
    const path = '/src/db/floor-client.ts'
    const { requestFloor } = (await import(
      path
    )) as typeof import('../../src/db/floor-client.ts')
    await requestFloor({
      type: 'run',
      saveId: 'default',
      floorId: 'ground-floor',
      checkpoint: 'operate-lift',
      nearLift: true,
      sql: "UPDATE ground_floor.elevators SET door_state = 'closed', current_floor = 1 WHERE elevator_id = 'lift-01'",
    })
  })
  await page.reload()
  await expect(
    page.getByRole('status').filter({ hasText: 'Second Floor' }),
  ).toBeVisible({ timeout: 15_000 })
  const reset = page.getByRole('button', { name: 'Reset Ground Floor' })
  await expect(reset).toBeEnabled()
  await reset.click()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(
    page.getByRole('status').filter({ hasText: 'Second Floor' }),
  ).toBeVisible()
  await reset.click()
  await page.getByRole('button', { name: 'Reset floor', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Anonymous' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('region', { name: 'Anonymous' })).toBeVisible({
    timeout: 15_000,
  })
})

test('standard gamepad opens the nearby inspector and navigates editor controls', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 16 }, () => ({ pressed: false }))
    Object.defineProperty(navigator, 'getGamepads', {
      value: () => [{ mapping: 'standard', buttons, axes: [0, 0] }],
    })
    document.hasFocus = () => true
    document.addEventListener('pad-press', (event) => {
      buttons[(event as CustomEvent<number>).detail].pressed = true
    })
  })
  const press = (index: number) =>
    page.evaluate((detail) => {
      document.dispatchEvent(new CustomEvent('pad-press', { detail }))
    }, index)
  await page.goto('/')
  await expect(
    page.getByRole('button', { name: 'Inspect Intake Desk' }),
  ).toBeVisible({ timeout: 15_000 })
  await press(0)
  await expect(
    page.getByRole('cell', { name: 'Riley', exact: true }),
  ).toBeVisible()
  await press(13)
  await expect(page.getByRole('button', { name: 'Browse table' })).toBeFocused()
  await press(1)
  await expect(page.getByRole('img', { name: 'Game world' })).toBeFocused()
})
