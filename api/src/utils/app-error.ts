import type { ApiErrorCode } from '@store/shared'

/**
 * An error that carries the HTTP status and the `code` the client sees.
 *
 * Anything thrown that is *not* an AppError is a bug, and the error handler
 * turns it into a 500 without leaking its message in production.
 */
export class AppError extends Error {
  readonly status: number
  readonly code: ApiErrorCode
  readonly details?: unknown

  constructor(status: number, code: ApiErrorCode, message: string, details?: unknown) {
    super(message)
    this.name = 'AppError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export const badRequest = (message: string, details?: unknown): AppError =>
  new AppError(400, 'BAD_REQUEST', message, details)

export const validationFailed = (details: unknown): AppError =>
  new AppError(400, 'VALIDATION_ERROR', 'Some of the details you entered are not valid.', details)

export const unauthorized = (message = 'Please sign in to continue.'): AppError =>
  new AppError(401, 'UNAUTHORIZED', message)

export const forbidden = (message = 'You do not have access to this.'): AppError =>
  new AppError(403, 'FORBIDDEN', message)

/**
 * Also used where a resource exists but is not the caller's: returning 404
 * rather than 403 keeps ids and slugs from being probed (CLAUDE.md section 7).
 */
export const notFound = (message = 'Not found.'): AppError =>
  new AppError(404, 'NOT_FOUND', message)

export const conflict = (code: ApiErrorCode, message: string): AppError =>
  new AppError(409, code, message)

export const tooManyRequests = (message = 'Too many requests. Please try again later.'): AppError =>
  new AppError(429, 'RATE_LIMITED', message)
