import { defineConfig } from 'vite'

export default defineConfig({
  base: process.env.PAGES_BASE ?? '/',
  optimizeDeps: { exclude: ['@electric-sql/pglite'] },
  worker: { format: 'es' },
})
