import type { ErrorRequestHandler, RequestHandler } from 'express'
import type { ApiError } from '@store/shared'
import { logger } from '../config/logger'
import { isProduction } from '../config/env'

/** 404 for any route that did not match. */
export const notFoundHandler: RequestHandler = (req, res) => {
  const body: ApiError = {
    error: { code: 'NOT_FOUND', message: `Cannot ${req.method} ${req.path}` },
  }
  res.status(404).json(body)
}

/**
 * Central error handler. Phase 2 extends this with an AppError class and Zod
 * validation errors; for now everything unexpected becomes a 500.
 */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  logger.error({ err }, 'Unhandled request error')

  const body: ApiError = {
    error: {
      code: 'INTERNAL',
      message: isProduction ? 'Something went wrong.' : String(err),
    },
  }

  res.status(500).json(body)
}
