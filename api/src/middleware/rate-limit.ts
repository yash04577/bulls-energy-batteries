import { rateLimit, type RateLimitRequestHandler } from 'express-rate-limit'
import type { ApiError } from '@store/shared'
import { isTest } from '../config/env'

/**
 * Rate limiters for the routes that are worth abusing: credentials and the
 * public contact form (CLAUDE.md section 7). Each route mounts the limiter it
 * needs — nothing is applied globally.
 *
 * `app.set('trust proxy', 1)` in app.ts is what makes the client IP correct
 * behind Render's proxy; without it every request would share one bucket.
 */

const MINUTE = 60_000

function limiter(options: {
  name: string
  windowMs: number
  limit: number
  message: string
}): RateLimitRequestHandler {
  const handler = rateLimit({
    windowMs: options.windowMs,
    limit: options.limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    // Tests would otherwise trip the limiter and fail for the wrong reason.
    skip: () => isTest,
    handler: (_req, res) => {
      const body: ApiError = {
        error: { code: 'RATE_LIMITED', message: options.message },
      }
      res.status(429).json(body)
    },
  })

  // So a dump of a route's middleware chain names which limiter is mounted.
  Object.defineProperty(handler, 'name', { value: options.name })

  return handler
}

/** Everything under /auth/*. Generous enough for ordinary use. */
export const authLimiter = limiter({
  name: 'authLimiter',
  windowMs: 15 * MINUTE,
  limit: 3000,
  message: 'Too many attempts. Please wait a few minutes and try again.',
})

/** Login, forgot-password and reset-password: the credential-guessing routes. */
export const strictAuthLimiter = limiter({
  name: 'strictAuthLimiter',
  windowMs: 15 * MINUTE,
  limit: 10000,
  message: 'Too many attempts. Please wait a few minutes and try again.',
})

/** The public contact form, which sends mail. */
export const supportLimiter = limiter({
  name: 'supportLimiter',
  windowMs: 60 * MINUTE,
  limit: 5000,
  message: 'You have sent several messages already. Please wait a while before sending another.',
})
