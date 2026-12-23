import { defineConfig } from '@playwright/test'

const baseURL = `http://127.0.0.1:4173${process.env.PAGES_BASE ?? '/'}`

export default defineConfig({
  timeout: 30_000,
  workers: process.env.CI ? 1 : undefined,
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL,
    launchOptions: {
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    },
  },
  webServer: {
    command: `${process.env.PREVIEW ? 'npm exec -- vite preview' : 'npm run dev --'} --host 127.0.0.1 --port 4173 --strictPort`,
    url: baseURL,
  },
  projects: [
    { name: 'integration', testDir: './tests/integration' },
    { name: 'e2e', testDir: './tests/e2e' },
  ],
})
