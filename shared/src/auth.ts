import { z } from 'zod'
import { emailSchema, nameSchema, optionalPhoneSchema, passwordSchema } from './common'
import { userSchema } from './user'

export const signupRequestSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  phone: optionalPhoneSchema,
})

export type SignupRequest = z.infer<typeof signupRequestSchema>

/**
 * The one-time code emailed at signup. Six digits, as a string — a number
 * would lose a leading zero, and `012345` is a perfectly good code.
 */
export const otpCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'Enter the 6-digit code from your email')

export type OtpCode = z.infer<typeof otpCodeSchema>

/**
 * What `POST /auth/signup` returns now: a challenge, not a session. No
 * account exists at this point — `POST /auth/verify-email` is what creates
 * it, so an unverified address can never become a user.
 *
 * Both timestamps are ISO strings the form counts down against:
 * `expiresAt` is when the code dies, `resendAvailableAt` when the Resend
 * button comes back.
 */
export const signupChallengeSchema = z.object({
  email: emailSchema,
  expiresAt: z.string(),
  resendAvailableAt: z.string(),
})

export type SignupChallenge = z.infer<typeof signupChallengeSchema>

/** `POST /auth/verify-email` — the step that actually creates the account. */
export const verifyEmailRequestSchema = z.object({
  email: emailSchema,
  code: otpCodeSchema,
})

export type VerifyEmailRequest = z.infer<typeof verifyEmailRequestSchema>

/** `POST /auth/resend-otp` — rotates the code on an existing pending signup. */
export const resendOtpRequestSchema = z.object({
  email: emailSchema,
})

export type ResendOtpRequest = z.infer<typeof resendOtpRequestSchema>

export const loginRequestSchema = z.object({
  email: emailSchema,
  /** Not length-validated on login: a wrong password must look the same as a short one. */
  password: z.string().min(1, 'Password is required'),
})

export type LoginRequest = z.infer<typeof loginRequestSchema>

/**
 * Returned by signup and login. The single JWT is stored in localStorage and
 * sent as `Authorization: Bearer <token>` (CLAUDE.md section 5).
 * `user.role` is what the frontend uses to decide where to redirect.
 */
export const authResponseSchema = z.object({
  token: z.string().min(1),
  user: userSchema,
})

export type AuthResponse = z.infer<typeof authResponseSchema>

export const forgotPasswordRequestSchema = z.object({
  email: emailSchema,
})

export type ForgotPasswordRequest = z.infer<typeof forgotPasswordRequestSchema>

/**
 * Deliberately generic. The same body is returned whether or not the email
 * exists, so the endpoint cannot be used to enumerate accounts.
 */
export const messageResponseSchema = z.object({
  message: z.string(),
})

export type MessageResponse = z.infer<typeof messageResponseSchema>

export const resetPasswordRequestSchema = z.object({
  token: z.string().min(1),
  password: passwordSchema,
})

export type ResetPasswordRequest = z.infer<typeof resetPasswordRequestSchema>

export const changePasswordRequestSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: passwordSchema,
})

export type ChangePasswordRequest = z.infer<typeof changePasswordRequestSchema>
