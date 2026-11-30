import mongoose from 'mongoose'
import { env } from './env'
import { logger } from './logger'

/**
 * Mongo connection lifecycle.
 *
 * `server.ts` connects before it listens; the test suite connects to an
 * in-memory server instead, which is why the URI is a parameter rather than
 * read straight from env.
 */

/** Reject query filters with fields that are not in the schema. */
mongoose.set('strictQuery', true)

let listenersBound = false

function bindConnectionLogging(): void {
  if (listenersBound) return
  listenersBound = true

  mongoose.connection.on('error', (err) => {
    logger.error({ err }, 'MongoDB connection error')
  })
  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB disconnected')
  })
}

export interface ConnectDbOptions {
  /**
   * Overrides the database named in the URI. The test suite uses this to give
   * each Vitest worker its own database on one shared in-memory server.
   */
  dbName?: string
}

export async function connectDb(
  uri: string = env.MONGODB_URI,
  options: ConnectDbOptions = {},
): Promise<void> {
  if (mongoose.connection.readyState === 1) return

  bindConnectionLogging()

  await mongoose.connect(uri, {
    ...(options.dbName ? { dbName: options.dbName } : {}),
    serverSelectionTimeoutMS: 10_000,
    // Index builds run on connect. Fine at MVP scale, where collections are
    // small; a larger dataset would want this off and `syncIndexes()` run as
    // a deploy step instead.
    autoIndex: true,
  })

  logger.info({ db: mongoose.connection.name }, 'MongoDB connected')
}

/**
 * Waits for every registered model's indexes to finish building.
 *
 * Mongoose starts index builds in the background when a model is first used
 * and does not wait for them. Until one finishes it constrains nothing — a
 * unique index that is still building will not reject a duplicate — and a
 * short-lived script can exit before its indexes exist at all. So the server
 * waits before it listens, and the seed scripts wait before they write.
 *
 * Only models that have been imported are registered, which is why this is
 * called from entry points, after the imports that pull the models in.
 */
export async function ensureIndexes(): Promise<void> {
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()))
}

export async function disconnectDb(): Promise<void> {
  await mongoose.disconnect()
}

/** True once the connection is usable. Handy for /health later. */
export function isDbConnected(): boolean {
  return mongoose.connection.readyState === 1
}
