import { Router } from 'express'
import {
  changePasswordRequestSchema,
  forgotPasswordRequestSchema,
  loginRequestSchema,
  resendOtpRequestSchema,
  resetPasswordRequestSchema,
  signupRequestSchema,
  verifyEmailRequestSchema,
} from '@store/shared'
import {
  changePassword,
  forgotPassword,
  login,
  me,
  resendOtp,
  resetPassword,
  signup,
  verifyEmail,
} from '../controllers/auth-controller'
import { requireAuth } from '../middleware/require-auth'
import { authLimiter, strictAuthLimiter } from '../middleware/rate-limit'
import { validate } from '../middleware/validate'
import { asyncHandler } from '../utils/async-handler'

/** Routes 1–6 (plus 1a and 1b) in shared/API.md. */
export const authRouter: Router = Router()

/*
 * The credential routes are rate limited (CLAUDE.md section 7), with a
 * stricter limit on the two worth guessing against.
 *
 * `GET /auth/me` is deliberately **not** limited. It is not a way in — it
 * already requires a valid token — and the web app calls it on every full
 * page load to restore the session. Metering it alongside login meant a
 * handful of reloads could exhaust the window and sign the user out, and
 * because the limiter counts by IP, everyone behind one office or mobile
 * NAT shared that budget.
 */
const credentialLimiter = authLimiter

authRouter.post(
  '/auth/signup',
  credentialLimiter,
  validate({ body: signupRequestSchema }),
  asyncHandler(signup),
)

/*
 * The two halves of signup. `/auth/verify-email` takes the stricter limiter:
 * it accepts a six-digit code, which is the one guessable secret in this
 * router. The per-signup attempt cap in the controller is the real defence —
 * this is only the outer fence.
 */
authRouter.post(
  '/auth/verify-email',
  strictAuthLimiter,
  validate({ body: verifyEmailRequestSchema }),
  asyncHandler(verifyEmail),
)

authRouter.post(
  '/auth/resend-otp',
  credentialLimiter,
  validate({ body: resendOtpRequestSchema }),
  asyncHandler(resendOtp),
)

authRouter.post(
  '/auth/login',
  strictAuthLimiter,
  validate({ body: loginRequestSchema }),
  asyncHandler(login),
)

authRouter.get('/auth/me', requireAuth, me)

authRouter.post(
  '/auth/forgot-password',
  strictAuthLimiter,
  validate({ body: forgotPasswordRequestSchema }),
  asyncHandler(forgotPassword),
)

authRouter.post(
  '/auth/reset-password',
  // Reset tokens are guessable targets too, so this keeps its limit.
  credentialLimiter,
  validate({ body: resetPasswordRequestSchema }),
  asyncHandler(resetPassword),
)

authRouter.post(
  '/auth/change-password',
  credentialLimiter,
  requireAuth,
  validate({ body: changePasswordRequestSchema }),
  asyncHandler(changePassword),
)
