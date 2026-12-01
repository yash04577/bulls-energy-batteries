import express, { type Express } from 'express'
import helmet from 'helmet'
import cors from 'cors'
import { pinoHttp } from 'pino-http'
import { logger } from './config/logger'
import { isAllowedOrigin } from './config/env'
import { healthRouter } from './routes/health'
import { authRouter } from './routes/auth'
import { profileRouter } from './routes/profile'
import { productsRouter } from './routes/products'
import { ordersRouter } from './routes/orders'
import { supportRouter } from './routes/support'
import { adminRouter } from './routes/admin'
import { paymentsRouter } from './routes/payments'
import { webhooksRouter } from './routes/webhooks'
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
  app.use(
    cors({
      /*
       * A function rather than a list, so preview deployments can be matched
       * by suffix (see `isAllowedOrigin`).
       *
       * `origin` is undefined for requests a browser did not make —  curl,
       * uptime checks, and the Razorpay webhook. CORS has nothing to say
       * about those, so they pass; the webhook's own signature check is what
       * guards it.
       */
      origin: (origin, callback) => {
        if (!origin) return callback(null, true)
        callback(null, isAllowedOrigin(origin))
      },
      credentials: false,
    }),
  )
  app.use(pinoHttp({ logger }))

  // The Razorpay webhook mounts `express.raw` and must come before the JSON
  // parser: its signature is verified against the exact bytes received, which
  // a parse-and-reserialise round trip would not preserve.
  app.use(webhooksRouter)

  app.use(express.json({ limit: '1mb' }))
  app.use(express.urlencoded({ extended: true, limit: '1mb' }))

  app.use(healthRouter)
  app.use(authRouter)
  app.use(profileRouter)
  app.use(productsRouter)
  app.use(ordersRouter)
  app.use(supportRouter)
  app.use(adminRouter)
  app.use(paymentsRouter)

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
