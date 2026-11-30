import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { userRoleSchema, type UserRole } from '@store/shared'
import { env } from '../config/env'

/**
 * The single JWT of the MVP: 7 days by default, sent as
 * `Authorization: Bearer <token>`, no refresh token (CLAUDE.md section 5).
 */

const jwtPayloadSchema = z.object({
  /** The user's id. `sub` is the registered claim for it. */
  sub: z.string().min(1),
  role: userRoleSchema,
})

export type TokenPayload = z.infer<typeof jwtPayloadSchema>

export function signToken(user: { id: string; role: UserRole }): string {
  return jwt.sign({ role: user.role } satisfies Omit<TokenPayload, 'sub'>, env.JWT_SECRET, {
    subject: user.id,
    // `JWT_EXPIRES_IN` is a free-form duration string ("7d"); jsonwebtoken's
    // types narrow it to its own literal union, which env values cannot be.
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  })
}

export class TokenExpiredError extends Error {}
export class InvalidTokenError extends Error {}

/**
 * Verifies a token and returns its payload. The two failure modes are kept
 * apart so callers can tell "sign in again" from "this token is nonsense".
 */
export function verifyToken(token: string): TokenPayload {
  let decoded: unknown
  try {
    decoded = jwt.verify(token, env.JWT_SECRET)
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      throw new TokenExpiredError('That session has expired.', { cause: err })
    }
    throw new InvalidTokenError('That token is not valid.', { cause: err })
  }

  const parsed = jwtPayloadSchema.safeParse(decoded)
  if (!parsed.success) {
    throw new InvalidTokenError('That token is not valid.')
  }
  return parsed.data
}
