import { MongoMemoryServer } from 'mongodb-memory-server'
import type { TestProject } from 'vitest/node'

/**
 * Starts one in-memory MongoDB for the entire test run and hands its URI to
 * every worker. Starting one per test file would cost a second or two each and
 * buy nothing — the workers stay isolated because each connects to its own
 * database inside this server (see setup.ts).
 */
export default async function setup(project: TestProject) {
  const mongod = await MongoMemoryServer.create()

  project.provide('mongoUri', mongod.getUri())

  return async function teardown() {
    await mongod.stop()
  }
}

declare module 'vitest' {
  export interface ProvidedContext {
    mongoUri: string
  }
}
