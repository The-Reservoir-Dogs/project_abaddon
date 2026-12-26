import type { Page } from '@playwright/test'

export async function answerZolom(page: Page) {
  await page
    .getByRole('button', { name: 'Run', exact: true })
    .click({ timeout: 30_000 })
  const next = page.getByRole('button', { name: 'Next', exact: true })
  await next.click()
  await next.click()
  await page.getByRole('button', { name: 'Help Zolom' }).click()
}

export async function openMenu(page: Page) {
  await page.getByRole('button', { name: 'Menu (Escape)' }).click()
}
