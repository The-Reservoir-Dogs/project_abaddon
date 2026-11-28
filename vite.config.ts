import { createReadStream } from 'node:fs'
import { defineConfig } from 'vite'

const base = process.env.PAGES_BASE ?? '/'

export default defineConfig({
  base,
  optimizeDeps: { exclude: ['@electric-sql/pglite'], include: ['libpg-query'] },
  plugins: [
    {
      name: 'libpg-query-dev-wasm',
      configureServer(server) {
        server.middlewares.use(
          `${base}node_modules/.vite/deps/libpg-query.wasm`,
          (_request, response) => {
            response.setHeader('Content-Type', 'application/wasm')
            createReadStream(
              new URL(
                './node_modules/libpg-query/wasm/libpg-query.wasm',
                import.meta.url,
              ),
            ).pipe(response)
          },
        )
      },
    },
  ],
  worker: {
    format: 'es',
    rollupOptions: {
      output: {
        assetFileNames: (asset) =>
          asset.names.includes('libpg-query.wasm')
            ? 'assets/libpg-query.wasm'
            : 'assets/[name]-[hash][extname]',
      },
    },
  },
})
