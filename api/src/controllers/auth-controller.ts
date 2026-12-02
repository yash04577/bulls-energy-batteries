import crypto from 'node:crypto'
import type { Types } from 'mongoose'
import type { Request, Response } from 'express'
import type {
  ApiSuccess,
  AuthResponse,
  ChangePasswordRequest,
  ForgotPasswordRequest,
  LoginRequest,
  MessageResponse,
  ResendOtpRequest,
  ResetPasswordRequest,
  SignupChallenge,
  SignupRequest,
  User,
  VerifyEmailRequest,
} from '@store/shared'
import { validBody } from '../middleware/validate'
import { currentUser } from '../middleware/require-auth'
import {
  MAX_OTP_ATTEMPTS,
  MAX_OTP_RESENDS,
  OTP_RESEND_COOLDOWN_MS,
  OTP_TTL_MS,
  PendingSignupModel,
  type PendingSignupDoc,
} from '../models/pending-signup'
import { ResetTokenModel, RESET_TOKEN_TTL_MS } from '../models/reset-token'
import { UserModel, toApiUser, type UserDoc } from '../models/user'
import {
  logUndeliverableSignupCode,
  sendPasswordResetEmail,
  sendSignupOtpEmail,
} from '../services/email'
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

/* ------------------------------------------------- signup + email verify */

/**
 * Signup is two steps now. `POST /auth/signup` creates **nothing**: it parks
 * the details in a `PendingSignup` and emails a code, and
 * `POST /auth/verify-email` is what creates the account. So an address that
 * was never confirmed can never become a user, and no route anywhere else has
 * to remember to check a verification flag.
 */

/** A factory, not a shared instance: one Error object reused across requests
 * would carry whichever stack happened to be captured first. */
const emailTaken = (): AppError =>
  new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists.')

const OTP_TTL_MINUTES = Math.round(OTP_TTL_MS / 60_000)

/**
 * `crypto.randomInt` rather than `Math.random`: a predictable code is no
 * better than no code at all. Padded, because `012345` is a valid code and
 * dropping its leading zero would make it a five-digit one nobody can enter.
 */
function generateOtp(): string {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, '0')
}

function toChallenge(pending: PendingSignupDoc): SignupChallenge {
  return {
    email: pending.email,
    expiresAt: pending.expiresAt.toISOString(),
    resendAvailableAt: new Date(
      pending.lastSentAt.getTime() + OTP_RESEND_COOLDOWN_MS,
    ).toISOString(),
  }
}

/**
 * Sends the code, and turns a delivery failure into a real error.
 *
 * The opposite of `forgotPassword`, which swallows send failures on purpose.
 * There the silence protects against account enumeration; here signup already
 * answers that question with `EMAIL_TAKEN`, and there is nothing to protect —
 * only someone waiting for mail that is never arriving.
 */
async function deliverSignupCode(options: {
  to: string
  name: string
  code: string
  /**
   * The pending signup this code belongs to. It is torn down if the send
   * fails — the stored code is the one nobody received, so leaving it would
   * strand the customer behind the resend cooldown waiting on mail that was
   * never sent. Dropping it means their retry starts clean.
   */
  pendingId: Types.ObjectId
}): Promise<void> {
  try {
    await sendSignupOtpEmail({
      to: options.to,
      name: options.name,
      code: options.code,
      expiresInMinutes: OTP_TTL_MINUTES,
    })
  } catch (err) {
    logger.error({ err, to: options.to }, 'Failed to send the signup verification code')
    await PendingSignupModel.deleteOne({ _id: options.pendingId })
    throw new AppError(
      502,
      'EMAIL_SEND_FAILED',
      'We could not send your verification code. Check the address and try again.',
    )
  }

  // No-ops unless Resend is unconfigured, which only happens locally.
  logUndeliverableSignupCode(options.to, options.code)
}

/** POST /auth/signup — step one. Returns a challenge, not a session. */
export async function signup(req: Request, res: Response): Promise<void> {
  const body = validBody<SignupRequest>(req)

  if (await UserModel.exists({ email: body.email })) {
    throw emailTaken()
  }

  const passwordHash = await hashPassword(body.password)
  const now = new Date()

  const existing = await PendingSignupModel.findOne({ email: body.email })
  const live = existing !== null && existing.expiresAt.getTime() > now.getTime()

  /*
   * Resubmitting the form for an address that already has a live code is
   * treated as a resend, not a fresh start — otherwise the cooldown below
   * could be walked straight past by posting to /auth/signup in a loop, and
   * an address nobody asked about would get mailed once per request.
   *
   * Inside the cooldown the details are still updated (the password may have
   * been corrected) but the code is left alone, so the one already in the
   * customer's inbox keeps working.
   */
  if (live) {
    const cooledDown = now.getTime() - existing.lastSentAt.getTime() >= OTP_RESEND_COOLDOWN_MS
    const rotate = cooledDown && existing.resendCount < MAX_OTP_RESENDS
    const code = rotate ? generateOtp() : null

    const pending = await PendingSignupModel.findOneAndUpdate(
      { _id: existing._id },
      {
        $set: {
          name: body.name,
          passwordHash,
          ...(body.phone ? { phone: body.phone } : {}),
          ...(code ? { codeHash: await hashPassword(code), lastSentAt: now, attempts: 0 } : {}),
        },
        ...(body.phone ? {} : { $unset: { phone: '' } }),
        ...(code ? { $inc: { resendCount: 1 } } : {}),
      },
      { returnDocument: 'after' },
    )

    // The document was there a line ago; if it vanished (TTL, a racing
    // verify) the details we just wrote are gone too, so start over.
    if (!pending) {
      throw new AppError(
        400,
        'NO_PENDING_SIGNUP',
        'Your signup has expired. Please enter your details again.',
      )
    }

    if (code) {
      await deliverSignupCode({
        to: pending.email,
        name: body.name,
        code,
        pendingId: pending._id,
      })
    }

    const response: ApiSuccess<SignupChallenge> = { data: toChallenge(pending) }
    res.status(202).json(response)
    return
  }

  const code = generateOtp()

  const pending = await PendingSignupModel.findOneAndUpdate(
    { email: body.email },
    {
      $set: {
        name: body.name,
        email: body.email,
        passwordHash,
        codeHash: await hashPassword(code),
        expiresAt: new Date(now.getTime() + OTP_TTL_MS),
        attempts: 0,
        lastSentAt: now,
        resendCount: 0,
        ...(body.phone ? { phone: body.phone } : {}),
      },
      ...(body.phone ? {} : { $unset: { phone: '' } }),
    },
    { upsert: true, returnDocument: 'after' },
  )

  await deliverSignupCode({
    to: body.email,
    name: body.name,
    code,
    pendingId: pending._id,
  })

  const response: ApiSuccess<SignupChallenge> = { data: toChallenge(pending) }
  res.status(202).json(response)
}

/** POST /auth/verify-email — step two, and the only place an account is born. */
export async function verifyEmail(req: Request, res: Response): Promise<void> {
  const body = validBody<VerifyEmailRequest>(req)

  const pending = await PendingSignupModel.findOne({ email: body.email }).select(
    '+codeHash +passwordHash',
  )

  if (!pending) {
    throw new AppError(
      400,
      'NO_PENDING_SIGNUP',
      'We have no signup waiting for this email. Please start again.',
    )
  }

  if (pending.expiresAt.getTime() < Date.now()) {
    await PendingSignupModel.deleteOne({ _id: pending._id })
    throw new AppError(400, 'OTP_EXPIRED', 'That code has expired. Please request a new one.')
  }

  if (pending.attempts >= MAX_OTP_ATTEMPTS) {
    await PendingSignupModel.deleteOne({ _id: pending._id })
    throw new AppError(
      400,
      'OTP_ATTEMPTS_EXCEEDED',
      'Too many incorrect codes. Please start again.',
    )
  }

  if (!(await verifyPassword(body.code, pending.codeHash))) {
    /*
     * `$inc` rather than a read-modify-write, so codes submitted in parallel
     * each cost an attempt — otherwise the cap could be ignored by firing
     * guesses at once.
     */
    const after = await PendingSignupModel.findOneAndUpdate(
      { _id: pending._id },
      { $inc: { attempts: 1 } },
      { returnDocument: 'after' },
    )

    const remaining = Math.max(0, MAX_OTP_ATTEMPTS - (after?.attempts ?? MAX_OTP_ATTEMPTS))

    if (remaining === 0) {
      await PendingSignupModel.deleteOne({ _id: pending._id })
      throw new AppError(
        400,
        'OTP_ATTEMPTS_EXCEEDED',
        'Too many incorrect codes. Please start again.',
      )
    }

    throw new AppError(400, 'OTP_INVALID', 'That code is not right.', {
      attemptsRemaining: remaining,
    })
  }

  let user
  try {
    user = await UserModel.create({
      name: pending.name,
      email: pending.email,
      passwordHash: pending.passwordHash,
      role: 'user',
      ...(pending.phone ? { phone: pending.phone } : {}),
      addresses: [],
    })
  } catch (err) {
    await PendingSignupModel.deleteOne({ _id: pending._id })
    // The unique index is the real arbiter: two verifications racing, or an
    // account created by some other path while this code was in an inbox.
    if (isDuplicateEmail(err)) throw emailTaken()
    throw err
  }

  await PendingSignupModel.deleteOne({ _id: pending._id })

  const response: ApiSuccess<AuthResponse> = { data: authResponse(user) }
  res.status(201).json(response)
}

/** POST /auth/resend-otp — a new code for a signup already in flight. */
export async function resendOtp(req: Request, res: Response): Promise<void> {
  const body = validBody<ResendOtpRequest>(req)

  const pending = await PendingSignupModel.findOne({ email: body.email })

  if (!pending || pending.expiresAt.getTime() < Date.now()) {
    if (pending) await PendingSignupModel.deleteOne({ _id: pending._id })
    throw new AppError(
      400,
      'NO_PENDING_SIGNUP',
      'Your signup has expired. Please enter your details again.',
    )
  }

  if (pending.resendCount >= MAX_OTP_RESENDS) {
    throw new AppError(
      429,
      'RATE_LIMITED',
      'You have asked for too many codes. Please start again in a few minutes.',
    )
  }

  const waited = Date.now() - pending.lastSentAt.getTime()
  if (waited < OTP_RESEND_COOLDOWN_MS) {
    throw new AppError(
      429,
      'OTP_RESEND_TOO_SOON',
      'Please wait a moment before asking for another code.',
      { retryAfterSeconds: Math.ceil((OTP_RESEND_COOLDOWN_MS - waited) / 1000) },
    )
  }

  const code = generateOtp()
  const now = new Date()

  /*
   * `attempts` goes back to zero with the new code. That does widen the
   * guessing budget to MAX_OTP_RESENDS × MAX_OTP_ATTEMPTS, but that is 30
   * guesses against a million values — and the alternative strands someone
   * who fat-fingered the old code five times and asked for a fresh one.
   */
  const updated = await PendingSignupModel.findOneAndUpdate(
    { _id: pending._id },
    {
      $set: { codeHash: await hashPassword(code), attempts: 0, lastSentAt: now },
      $inc: { resendCount: 1 },
    },
    { returnDocument: 'after' },
  )

  await deliverSignupCode({
    to: pending.email,
    name: pending.name,
    code,
    pendingId: pending._id,
  })

  const response: ApiSuccess<SignupChallenge> = { data: toChallenge(updated ?? pending) }
  res.status(200).json(response)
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
