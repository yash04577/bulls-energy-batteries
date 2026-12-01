import { createApp } from './app'
import { connectDb, disconnectDb, ensureIndexes } from './config/db'
import { env, webOriginPreviewSuffix, webOrigins } from './config/env'
import { logger } from './config/logger'

/**
 * Starts the API. The database connection is established *before* the server
 * listens, so an instance that cannot reach Mongo never accepts a request.
 */
async function start(): Promise<void> {
  await connectDb()
  await ensureIndexes()

  const app = createApp()

  const server = app.listen(env.PORT, () => {
    logger.info(`API listening on port ${env.PORT}`)
    // Printed every boot because a CORS misconfiguration is otherwise silent:
    // the browser just reports a blocked request and the server logs nothing.
    logger.info(
      { webOrigins, previewSuffix: webOriginPreviewSuffix ?? '(none)' },
      'CORS: allowed browser origins',
    )
  })

  let shuttingDown = false

  function shutdown(signal: string): void {
    if (shuttingDown) return
    shuttingDown = true

    logger.info(`${signal} received, shutting down`)
    server.close(() => {
      void disconnectDb().finally(() => process.exit(0))
    })
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'))
  process.on('SIGINT', () => shutdown('SIGINT'))
}

start().catch((err: unknown) => {
  logger.error({ err }, 'Failed to start the API')
  process.exit(1)
})
