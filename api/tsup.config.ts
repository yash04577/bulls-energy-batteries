import { defineConfig } from 'tsup'

export default defineConfig({
  entry: ['src/server.ts'],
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
