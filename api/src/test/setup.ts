import mongoose from 'mongoose'
import { afterAll, afterEach, beforeAll, inject } from 'vitest'
import { connectDb, disconnectDb } from '../config/db'

/**
 * Connects each worker to its own database on the shared in-memory server, and
 * empties it between tests.
 *
 * The per-worker database matters: test files run in parallel against one
 * mongod, so a single shared database would have one file's cleanup deleting
 * another file's fixtures mid-test.
 */
const workerId = process.env.VITEST_WORKER_ID ?? '1'

beforeAll(async () => {
  await connectDb(inject('mongoUri'), { dbName: `store-test-${workerId}` })
})

afterEach(async () => {
  const { collections } = mongoose.connection
  await Promise.all(Object.values(collections).map((collection) => collection.deleteMany({})))
})

afterAll(async () => {
  await disconnectDb()
})
