import { expect, type Page } from '@playwright/test'

export async function startGame(page: Page) {
  await page.goto('./')
  await skipCutscene(page)
}

export async function closeCutscene(page: Page) {
  await page
    .getByRole('dialog', { name: 'The Revelation' })
    .getByRole('button', { name: 'Skip', exact: true })
    .click({ timeout: 30_000 })
}

export async function skipCutscene(page: Page) {
  await closeCutscene(page)
  await page.getByRole('button', { name: 'Skip tutorials' }).click()
  await expect(page.getByRole('img', { name: 'Game world' })).toBeFocused()
  await expect(
    page.getByRole('button', { name: 'SQL editor (E)' }),
  ).toBeEnabled({ timeout: 30_000 })
}

export async function answerZolom(page: Page) {
  await page
    .getByRole('button', { name: 'Run', exact: true })
    .click({ timeout: 30_000 })
  const next = page.getByRole('button', { name: /^(Next|Skip)$/ })
  const help = page.getByRole('button', { name: 'Help Zolom' })
  await expect(async () => {
    if (!(await help.isVisible())) await next.click({ timeout: 1_000 })
    await expect(help).toBeVisible({ timeout: 500 })
  }).toPass({ timeout: 30_000 })
  await help.click()
}

export async function openMenu(page: Page) {
  await page.getByRole('button', { name: 'Menu (Escape)' }).click()
}
