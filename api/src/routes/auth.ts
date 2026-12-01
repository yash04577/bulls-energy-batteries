import { Router } from 'express'
import {
  changePasswordRequestSchema,
  forgotPasswordRequestSchema,
  loginRequestSchema,
  resetPasswordRequestSchema,
  signupRequestSchema,
} from '@store/shared'
import {
  changePassword,
  forgotPassword,
  login,
  me,
  resetPassword,
  signup,
} from '../controllers/auth-controller'
import { requireAuth } from '../middleware/require-auth'
import { authLimiter, strictAuthLimiter } from '../middleware/rate-limit'
import { validate } from '../middleware/validate'
import { asyncHandler } from '../utils/async-handler'

/** Routes 1–6 in shared/API.md. */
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
