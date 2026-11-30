import crypto from 'node:crypto'
import type { Request, Response } from 'express'
import type {
  ApiSuccess,
  AuthResponse,
  ChangePasswordRequest,
  ForgotPasswordRequest,
  LoginRequest,
  MessageResponse,
  ResetPasswordRequest,
  SignupRequest,
  User,
} from '@store/shared'
import { validBody } from '../middleware/validate'
import { currentUser } from '../middleware/require-auth'
import { ResetTokenModel, RESET_TOKEN_TTL_MS } from '../models/reset-token'
import { UserModel, toApiUser, type UserDoc } from '../models/user'
import { sendPasswordResetEmail } from '../services/email'
import { logger } from '../config/logger'
import { AppError, unauthorized } from '../utils/app-error'
import { hashPassword, verifyPassword } from '../utils/password'
import { signToken } from '../utils/jwt'

/**
 * Deliberately identical for "no such account" and "wrong password", so login
 * cannot be used to find out which emails are registered (CLAUDE.md section 7).
 */
const INVALID_CREDENTIALS = 'That email or password is not right.'

/**
 * A bcrypt hash of a value nobody will ever submit, compared against when no
 * user matches — so a request for an unknown email costs about as much as one
 * for a known email. Without it, response time alone would answer the question
 * the generic message above refuses to.
 *
 * Generated on first use rather than hard-coded, so it is always a valid hash
 * at the cost the real hashes use.
 */
let dummyHash: Promise<string> | null = null

function timingDecoyHash(): Promise<string> {
  dummyHash ??= hashPassword(crypto.randomBytes(32).toString('hex'))
  return dummyHash
}

function authResponse(user: UserDoc): AuthResponse {
  const apiUser: User = toApiUser(user)
  return { token: signToken({ id: apiUser.id, role: apiUser.role }), user: apiUser }
}

function isDuplicateEmail(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { code?: unknown }).code === 11000 &&
    'email' in ((err as { keyPattern?: Record<string, unknown> }).keyPattern ?? {})
  )
}

/** POST /auth/signup */
export async function signup(req: Request, res: Response): Promise<void> {
  const body = validBody<SignupRequest>(req)

  const emailTaken = new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists.')

  if (await UserModel.exists({ email: body.email })) {
    throw emailTaken
  }

  let user
  try {
    user = await UserModel.create({
      name: body.name,
      email: body.email,
      passwordHash: await hashPassword(body.password),
      role: 'user',
      ...(body.phone ? { phone: body.phone } : {}),
      addresses: [],
    })
  } catch (err) {
    // Two signups for the same email at once: the unique index is what
    // actually decides, and the loser gets the same 409 as a late arrival.
    if (isDuplicateEmail(err)) throw emailTaken
    throw err
  }

  const body_: ApiSuccess<AuthResponse> = { data: authResponse(user) }
  res.status(201).json(body_)
}

/** POST /auth/login */
export async function login(req: Request, res: Response): Promise<void> {
  const body = validBody<LoginRequest>(req)

  const user = await UserModel.findOne({ email: body.email }).select('+passwordHash')

  const matches = await verifyPassword(
    body.password,
    user?.passwordHash ?? (await timingDecoyHash()),
  )
  if (!user || !matches) {
    throw new AppError(401, 'INVALID_CREDENTIALS', INVALID_CREDENTIALS)
  }

  // The response carries `user.role`; where an admin lands is the frontend's
  // decision, and the API's own guards are what protect /admin/*.
  const body_: ApiSuccess<AuthResponse> = { data: authResponse(user) }
  res.status(200).json(body_)
}

/** GET /auth/me — how the web app verifies a token it restored from localStorage. */
export function me(req: Request, res: Response): void {
  const body: ApiSuccess<User> = { data: toApiUser(currentUser(req)) }
  res.status(200).json(body)
}

/** Reset tokens are high-entropy already, so a fast hash is the right one here. */
function hashResetToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

/** POST /auth/forgot-password */
export async function forgotPassword(req: Request, res: Response): Promise<void> {
  const body = validBody<ForgotPasswordRequest>(req)

  const user = await UserModel.findOne({ email: body.email })

  if (user) {
    // Issuing a new link retires any earlier one, so a leaked older email
    // cannot still be used.
    await ResetTokenModel.updateMany(
      { user: user._id, usedAt: { $exists: false } },
      { $set: { usedAt: new Date() } },
    )

    const token = crypto.randomBytes(32).toString('hex')

    await ResetTokenModel.create({
      user: user._id,
      tokenHash: hashResetToken(token),
      expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
    })

    try {
      await sendPasswordResetEmail({ to: user.email, name: user.name, token })
    } catch (err) {
      // Swallowed on purpose: a delivery failure must not turn into a 500,
      // because a 500 here would mean "this address is registered".
      logger.error({ err }, 'Failed to send the password reset email')
    }
  }

  // The same body either way (CLAUDE.md section 7).
  const response: ApiSuccess<MessageResponse> = {
    data: { message: 'If that email is registered, we have sent a reset link.' },
  }
  res.status(200).json(response)
}

/** POST /auth/reset-password */
export async function resetPassword(req: Request, res: Response): Promise<void> {
  const body = validBody<ResetPasswordRequest>(req)

  /**
   * Claiming the token and checking it are one atomic step: `usedAt` is set by
   * the same query that finds it, so two requests carrying the same token
   * cannot both succeed. A token that is already spent simply does not match.
   */
  const claimed = await ResetTokenModel.findOneAndUpdate(
    { tokenHash: hashResetToken(body.token), usedAt: { $exists: false } },
    { $set: { usedAt: new Date() } },
    { returnDocument: 'after' },
  )

  if (!claimed) {
    throw new AppError(400, 'INVALID_TOKEN', 'This link is not valid. Please request a new one.')
  }

  if (claimed.expiresAt.getTime() < Date.now()) {
    throw new AppError(400, 'TOKEN_EXPIRED', 'This link has expired. Please request a new one.')
  }

  await UserModel.updateOne(
    { _id: claimed.user },
    { $set: { passwordHash: await hashPassword(body.password) } },
  )

  const response: ApiSuccess<MessageResponse> = {
    data: { message: 'Your password has been reset. You can sign in now.' },
  }
  res.status(200).json(response)
}

/** POST /auth/change-password */
export async function changePassword(req: Request, res: Response): Promise<void> {
  const body = validBody<ChangePasswordRequest>(req)
  const user = currentUser(req)

  // `requireAuth` loaded the user without the hash, so fetch it deliberately.
  const withHash = await UserModel.findById(user._id).select('+passwordHash')
  if (!withHash) {
    throw unauthorized()
  }

  if (!(await verifyPassword(body.currentPassword, withHash.passwordHash))) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Your current password is not right.')
  }

  withHash.passwordHash = await hashPassword(body.newPassword)
  await withHash.save()

  const response: ApiSuccess<MessageResponse> = {
    data: { message: 'Your password has been updated.' },
  }
  res.status(200).json(response)
}
