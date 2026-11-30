import express, { type Express } from 'express'
import helmet from 'helmet'
import cors from 'cors'
import { pinoHttp } from 'pino-http'
import { logger } from './config/logger'
import { webOrigins } from './config/env'
import { healthRouter } from './routes/health'
import { authRouter } from './routes/auth'
import { profileRouter } from './routes/profile'
import { productsRouter } from './routes/products'
import { ordersRouter } from './routes/orders'
import { supportRouter } from './routes/support'
import { adminRouter } from './routes/admin'
import { errorHandler, notFoundHandler } from './middleware/error-handler'

/**
 * Builds the Express app without starting it, so tests (Vitest + supertest)
 * can import it directly. `server.ts` is the only place that listens.
 */
export function createApp(): Express {
  const app = express()

  // Render/Vercel sit behind a proxy; needed for correct IPs in rate limiting.
  app.set('trust proxy', 1)
  app.disable('x-powered-by')

  app.use(helmet())
  app.use(cors({ origin: webOrigins, credentials: false }))
  app.use(pinoHttp({ logger }))

  // NOTE: the Razorpay webhook route (Phase 2) mounts `express.raw` *before*
  // this JSON parser, because its signature is verified against the raw body.
  app.use(express.json({ limit: '1mb' }))
  app.use(express.urlencoded({ extended: true, limit: '1mb' }))

  app.use(healthRouter)
  app.use(authRouter)
  app.use(profileRouter)
  app.use(productsRouter)
  app.use(ordersRouter)
  app.use(supportRouter)
  app.use(adminRouter)

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
