import { expect, test } from '@playwright/test'
import { openMenu, startGame } from './story.ts'

test('a row converted to player clears its old object anchor', async ({
  page,
}) => {
  test.skip(
    Boolean(process.env.PREVIEW),
    'Imports the renderer directly in dev',
  )
  await page.route('**/scene-test', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<canvas style="width:100vw;height:100vh"></canvas>',
    }),
  )
  await page.goto('./scene-test')
  const anchors = await page.evaluate(async () => {
    const canvasModule = '/src/engine/canvas.ts'
    const floorModule = '/src/floors/ground-floor/plan.ts'
    const { createCanvas } = (await import(
      canvasModule
    )) as typeof import('../../src/engine/canvas.ts')
    const { groundPlan } = (await import(
      floorModule
    )) as typeof import('../../src/floors/ground-floor/plan.ts')
    const engine = createCanvas(
      document.querySelector('canvas')!,
      groundPlan,
      () => {},
      () => false,
    )
    const row = {
      source: 'objects',
      id: 'converted',
      kind: 'prop' as const,
      x: 230,
      y: 600,
      width: 32,
      height: 40,
      layer: 0,
      label: '',
      solid: false,
      assetKey: null,
      ctaKey: null,
      attrs: null,
    }
    const player = { ...row, id: 'player', y: 680, kind: 'player' as const }
    const frame = () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      )
    try {
      await engine.ready
      engine.apply([player, row])
      await frame()
      const before = Boolean(engine.anchor(row))
      engine.apply([{ ...row, kind: 'player' }])
      await frame()
      const converted = Boolean(engine.anchor(row))
      engine.apply([player, row])
      await frame()
      return [before, converted, Boolean(engine.anchor(row))]
    } finally {
      engine.destroy()
    }
  })
  expect(anchors).toEqual([true, false, true])
})

for (const failure of ['lost reply', 'failed refresh'] as const) {
  test(`locks writes after ${failure} until reload`, async ({ page }) => {
    test.setTimeout(60_000)
    await startGame(page)
    const open = page.getByRole('button', { name: 'SQL editor (E)' })
    await expect(open).toBeEnabled({ timeout: 30_000 })
    await page.evaluate((failure) => {
      const post = Worker.prototype.postMessage
      Worker.prototype.postMessage = function (message: unknown) {
        if ((message as { type: string }).type === 'run') {
          const receive = this.onmessage
          this.onmessage = (event: MessageEvent) => {
            if (!event.data.objects) return receive?.call(this, event)
            if (failure === 'lost reply') this.dispatchEvent(new Event('error'))
            else
              receive?.call(
                this,
                new MessageEvent('message', {
                  data: {
                    ...event.data,
                    objects: undefined,
                    refreshFailed: true,
                  },
                }),
              )
          }
        }
        Reflect.apply(post, this, [message])
      }
    }, failure)
    await open.click()
    const sql = page.getByRole('textbox', { name: 'SQL' })
    const run = page.getByRole('button', { name: 'Run SQL' })
    await sql.fill(
      "UPDATE world.objects SET label = 'Committed edit' WHERE id = 'board-01'",
    )
    await run.click()
    const warning =
      failure === 'lost reply'
        ? /Floor worker disconnected/
        : /Write committed. Reload/
    await expect(page.getByText(warning).first()).toBeVisible({
      timeout: 15_000,
    })
    await expect(run).toBeDisabled()
    await page.getByRole('button', { name: 'Close editor' }).click()
    await openMenu(page)
    await expect(
      page.getByRole('button', { name: 'Reset Ground Floor' }),
    ).toBeDisabled()
    await page.reload()
    await expect(open).toBeEnabled({ timeout: 30_000 })
    await open.click()
    await sql.fill("SELECT label FROM world.objects WHERE id = 'board-01'")
    await run.click()
    await expect(
      page.getByRole('cell', { name: 'Committed edit' }),
    ).toBeVisible({ timeout: 15_000 })
  })
}
