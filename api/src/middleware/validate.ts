import type { Request, RequestHandler } from 'express'
import type { ZodType } from 'zod'
import { validationFailed } from '../utils/app-error'

/**
 * Zod validation for request bodies, query strings and route params, using the
 * schemas from `@store/shared` (CLAUDE.md section 7). A failure is always
 * `400 VALIDATION_ERROR` with the field issues in `details`.
 *
 * Parsed values land on `req.valid` rather than overwriting `req.query`:
 * Express 5 defines `query` as a getter, so assigning to it throws. Reading
 * them back goes through `validBody` / `validQuery` / `validParams`.
 */
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      valid?: {
        body?: unknown
        query?: unknown
        params?: unknown
      }
    }
  }
}

export interface ValidationSchemas {
  body?: ZodType
  query?: ZodType
  params?: ZodType
}

interface Issue {
  path: string
  message: string
}

function issuesFrom(error: { issues: readonly { path: PropertyKey[]; message: string }[] }): Issue[] {
  return error.issues.map((issue) => ({
    path: issue.path.map(String).join('.'),
    message: issue.message,
  }))
}

export function validate(schemas: ValidationSchemas): RequestHandler {
  // Named rather than anonymous so it is identifiable in a stack trace and in
  // a dump of a route's middleware chain.
  return function validateRequest(req, _res, next) {
    const valid: NonNullable<Request['valid']> = {}

    for (const key of ['body', 'query', 'params'] as const) {
      const schema = schemas[key]
      if (!schema) continue

      const result = schema.safeParse(req[key])
      if (!result.success) {
        next(validationFailed(issuesFrom(result.error)))
        return
      }

      valid[key] = result.data
    }

    req.valid = valid
    next()
  }
}

/**
 * Reads a value parsed by `validate()`.
 *
 * The cast cannot be avoided — Express's Request type has no way to know which
 * schema a route mounted. It is sound as long as the type argument matches the
 * schema given to `validate()` on the same route; the throw below catches the
 * other mistake, mounting the handler without the middleware.
 */
function read<T>(req: Request, key: 'body' | 'query' | 'params'): T {
  const value = req.valid?.[key]
  if (value === undefined) {
    throw new Error(`No validated ${key} on this request. Did you forget validate({ ${key} })?`)
  }
  return value as T
}

export const validBody = <T,>(req: Request): T => read<T>(req, 'body')
export const validQuery = <T,>(req: Request): T => read<T>(req, 'query')
export const validParams = <T,>(req: Request): T => read<T>(req, 'params')
