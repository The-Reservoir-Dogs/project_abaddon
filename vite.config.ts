import { defineConfig } from 'vite'

export default defineConfig({
  optimizeDeps: { exclude: ['@electric-sql/pglite'], include: ['libpg-query'] },
  worker: {
    format: 'es',
    rollupOptions: {
      output: {
        // libpg-query also eagerly loads its WASM next to the compiled worker.
        assetFileNames: (asset) =>
          asset.names.includes('libpg-query.wasm')
            ? 'assets/libpg-query.wasm'
            : 'assets/[name]-[hash][extname]',
      },
    },
  },
})
