import type { NextFunction, Request, RequestHandler, Response } from 'express'

type AsyncRequestHandler = (req: Request, res: Response, next: NextFunction) => Promise<unknown>

/**
 * Forwards a rejected promise to the error handler.
 *
 * Express 5 already does this for async handlers, so this is belt and braces —
 * but it also pins the handler's type, which keeps a stray non-promise return
 * from silently type-checking.
 */
export function asyncHandler(fn: AsyncRequestHandler): RequestHandler {
  // Carries the wrapped handler's name, so a route's middleware chain reads
  // as the handler it actually runs rather than as `anonymous`.
  const wrapped: RequestHandler = (req, res, next) => {
    void Promise.resolve(fn(req, res, next)).catch(next)
  }

  Object.defineProperty(wrapped, 'name', { value: fn.name || 'asyncRoute' })

  return wrapped
}
