import type { ErrorRequestHandler, RequestHandler } from 'express'
import { ZodError } from 'zod'
import mongoose from 'mongoose'
import type { ApiError } from '@store/shared'
import { logger } from '../config/logger'
import { isProduction } from '../config/env'
import { AppError } from '../utils/app-error'

/** 404 for any route that did not match. */
export const notFoundHandler: RequestHandler = (req, res) => {
  const body: ApiError = {
    error: { code: 'NOT_FOUND', message: `Cannot ${req.method} ${req.path}` },
  }
  res.status(404).json(body)
}

/** Express's body parser tags its own failures; they are client errors, not bugs. */
interface BodyParserError extends Error {
  type?: string
  status?: number
}

function isDuplicateKeyError(err: unknown): err is { keyPattern?: Record<string, unknown> } {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === 11000
  )
}

/** Maps anything thrown during a request onto the error envelope. */
function toApiError(err: unknown): { status: number; body: ApiError } {
  if (err instanceof AppError) {
    return {
      status: err.status,
      body: {
        error: {
          code: err.code,
          message: err.message,
          ...(err.details === undefined ? {} : { details: err.details }),
        },
      },
    }
  }

  // A schema parsed outside validate() — a response mapper, say.
  if (err instanceof ZodError) {
    return {
      status: 400,
      body: {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Some of the details you entered are not valid.',
          details: err.issues.map((issue) => ({
            path: issue.path.map(String).join('.'),
            message: issue.message,
          })),
        },
      },
    }
  }

  if (err instanceof mongoose.Error.ValidationError) {
    return {
      status: 400,
      body: {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Some of the details you entered are not valid.',
          details: Object.values(err.errors).map((issue) => ({
            path: issue.path,
            message: issue.message,
          })),
        },
      },
    }
  }

  // A malformed id reached a query. Treated as "no such thing" so ids cannot
  // be probed by shape.
  if (err instanceof mongoose.Error.CastError) {
    return { status: 404, body: { error: { code: 'NOT_FOUND', message: 'Not found.' } } }
  }

  if (isDuplicateKeyError(err)) {
    const field = Object.keys(err.keyPattern ?? {})[0]
    return {
      status: 409,
      body: {
        error: {
          code: 'CONFLICT',
          message: field ? `That ${field} is already taken.` : 'That already exists.',
        },
      },
    }
  }

  const parserError = err as BodyParserError
  if (parserError?.type === 'entity.too.large') {
    return {
      status: 413,
      body: { error: { code: 'BAD_REQUEST', message: 'That request body is too large.' } },
    }
  }
  if (parserError?.type === 'entity.parse.failed') {
    return {
      status: 400,
      body: { error: { code: 'BAD_REQUEST', message: 'That request body is not valid JSON.' } },
    }
  }

  return {
    status: 500,
    body: {
      error: {
        code: 'INTERNAL',
        message: isProduction ? 'Something went wrong.' : String(err),
      },
    },
  }
}

/**
 * Central error handler. Everything leaves through here, so the envelope is
 * identical on every route (CLAUDE.md section 5).
 */
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const { status, body } = toApiError(err)

  // Expected 4xx are noise at error level; only real failures are logged as
  // errors. The logger's redaction keeps tokens and secrets out either way.
  if (status >= 500) {
    logger.error({ err, method: req.method, path: req.path }, 'Unhandled request error')
  } else {
    logger.debug(
      { code: body.error.code, method: req.method, path: req.path },
      'Request rejected',
    )
  }

  if (res.headersSent) return

  res.status(status).json(body)
}
