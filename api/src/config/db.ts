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

export async function disconnectDb(): Promise<void> {
  await mongoose.disconnect()
}

/** True once the connection is usable. Handy for /health later. */
export function isDbConnected(): boolean {
  return mongoose.connection.readyState === 1
}
