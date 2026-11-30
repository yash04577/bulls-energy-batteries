import type { Request, RequestHandler } from 'express'
import type { HydratedDocument } from 'mongoose'
import { UserModel, type UserDoc } from '../models/user'
import { forbidden, unauthorized } from '../utils/app-error'
import { InvalidTokenError, TokenExpiredError, verifyToken } from '../utils/jwt'

/**
 * The real security boundary. The route guards in the web app are for UX only
 * (CLAUDE.md section 5) — nothing is trusted unless it has been through here.
 */
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: HydratedDocument<UserDoc>
    }
  }
}

function bearerToken(req: Request): string | null {
  const header = req.get('authorization')
  if (!header) return null

  const [scheme, token] = header.split(' ')
  if (scheme?.toLowerCase() !== 'bearer' || !token) return null

  return token
}

/**
 * Requires a valid JWT and loads the user it names.
 *
 * The user is re-read on every request rather than trusted from the token, so
 * a deleted account or a changed role takes effect immediately — a stale token
 * cannot keep rights its owner no longer has.
 *
 * Missing, malformed and expired tokens are all a flat 401 UNAUTHORIZED, which
 * is what the web client watches for to sign the user out.
 */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const token = bearerToken(req)
  if (!token) {
    next(unauthorized())
    return
  }

  let payload
  try {
    payload = verifyToken(token)
  } catch (err) {
    if (err instanceof TokenExpiredError || err instanceof InvalidTokenError) {
      next(unauthorized())
      return
    }
    next(err)
    return
  }

  UserModel.findById(payload.sub)
    .then((user) => {
      if (!user) {
        next(unauthorized())
        return
      }
      req.user = user
      next()
    })
    .catch(next)
}

/**
 * Attaches the user when the request carries a valid token, and does nothing
 * when it does not. For routes that work either way — the contact form, which
 * anyone may use but which links the message to an account when it can.
 *
 * A bad token is treated as no token here rather than as an error: the route
 * is public, and someone with a stale token should still be able to send a
 * message.
 */
export const optionalAuth: RequestHandler = (req, res, next) => {
  if (!bearerToken(req)) {
    next()
    return
  }

  requireAuth(req, res, (err?: unknown) => {
    if (err) {
      req.user = undefined
    }
    next()
  })
}

/** Must be mounted after `requireAuth`. Guards every /admin/* route. */
export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (!req.user) {
    next(unauthorized())
    return
  }
  if (req.user.role !== 'admin') {
    next(forbidden())
    return
  }
  next()
}

/**
 * The signed-in user, for handlers mounted behind `requireAuth`. Throws rather
 * than returning undefined, so a handler can never read `req.user` on a route
 * that forgot the middleware.
 */
export function currentUser(req: Request): HydratedDocument<UserDoc> {
  if (!req.user) {
    throw new Error('No user on this request. Did you forget requireAuth?')
  }
  return req.user
}
