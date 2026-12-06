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
    'src/scripts/backfill-gst.ts',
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
  // Everything else stays an external runtime import — tsup's default, but
  // stated for `pdfkit`, which reads its built-in font metrics (.afm files)
  // from its own package directory at runtime. Bundling it would leave those
  // behind and every invoice download would fail in production only.
  external: ['pdfkit'],
})
