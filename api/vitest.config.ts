import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    // One in-memory MongoDB is started for the whole run and shared; each
    // worker gets its own database inside it. See src/test/global-setup.ts.
    globalSetup: ['./src/test/global-setup.ts'],
    setupFiles: ['./src/test/setup.ts'],
    // Starting mongod and building indexes is slower than a unit test.
    testTimeout: 20_000,
    hookTimeout: 60_000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.ts'],
      // Entry points, fixtures and seed data: either not reachable from a
      // test or not worth asserting on.
      exclude: [
        'src/**/*.test.ts',
        'src/test/**',
        'src/server.ts',
        'src/scripts/**',
        'src/config/logger.ts',
      ],
    },
  },
})
