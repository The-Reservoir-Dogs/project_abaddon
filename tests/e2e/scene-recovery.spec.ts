import { expect, test } from '@playwright/test'
import { openMenu, startGame } from './story.ts'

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
      "UPDATE ground_floor.props SET label = 'Committed edit' WHERE prop_id = 'board1'",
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
    await sql.fill(
      "SELECT label FROM ground_floor.props WHERE prop_id = 'board1'",
    )
    await run.click()
    await expect(
      page.getByRole('cell', { name: 'Committed edit' }),
    ).toBeVisible({ timeout: 15_000 })
  })
}
