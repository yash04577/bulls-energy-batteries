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
