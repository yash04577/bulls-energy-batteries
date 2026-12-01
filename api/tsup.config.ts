import { defineConfig } from 'tsup'

export default defineConfig({
  // The seed scripts are built too, so they can be run on a deployed instance
  // (`node dist/scripts/seed-admin.js`) where tsx and the other devDependencies
  // are not installed.
  entry: [
    'src/server.ts',
    'src/scripts/seed-admin.ts',
    'src/scripts/seed-products.ts',
    'src/scripts/migrate-paise-to-rupees.ts',
  ],
  outDir: 'dist',
  format: ['esm'],
  target: 'node20',
  platform: 'node',
  sourcemap: true,
  clean: true,
  // @store/shared is published as raw TypeScript source, so it must be
  // bundled in rather than left as a runtime import.
  noExternal: ['@store/shared'],
})
