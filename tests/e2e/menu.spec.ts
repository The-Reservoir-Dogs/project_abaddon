import { expect, test } from '@playwright/test'
import { startGame } from './story.ts'

test('arrow keys move through the menu and Enter chooses an option', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await startGame(page)
  await expect(
    page.getByRole('button', { name: 'SQL editor (E)' }),
  ).toBeEnabled({ timeout: 30_000 })
  const option = (name: string) =>
    page.getByRole('button', { name, exact: true })
  await page.keyboard.press('Escape')
  await expect(option('Resume')).toBeFocused()
  for (const name of [
    'Export Save',
    'Import Save',
    'Replay tutorials',
    'Reset Ground Floor',
  ]) {
    await page.keyboard.press('ArrowDown')
    await expect(option(name)).toBeFocused()
  }
  await page.keyboard.press('Enter')
  await expect(option('Cancel')).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(option('Reset floor')).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.keyboard.press('Escape')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowUp')
  await expect(option('Resume')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.getByRole('img', { name: 'Game world' })).toBeFocused()
})

test('gamepad Start opens the menu and South chooses an option', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 16 }, () => ({ pressed: false }))
    Object.defineProperty(navigator, 'getGamepads', {
      value: () => [{ mapping: 'standard', buttons, axes: [0, 0, 0, 0] }],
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
  await startGame(page)
  await expect(
    page.getByRole('button', { name: 'SQL editor (E)' }),
  ).toBeEnabled({ timeout: 30_000 })
  await press(9)
  await expect(page.getByRole('button', { name: 'Resume' })).toBeFocused()
  await press(13)
  await expect(page.getByRole('button', { name: 'Export Save' })).toBeFocused()
  await press(12)
  await expect(page.getByRole('button', { name: 'Resume' })).toBeFocused()
  await press(0)
  await expect(page.getByRole('dialog')).toBeHidden()
})
