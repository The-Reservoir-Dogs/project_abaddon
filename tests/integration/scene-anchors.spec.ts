import { expect, test } from '@playwright/test'

test('a row converted to player clears its old object anchor', async ({
  page,
}) => {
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
