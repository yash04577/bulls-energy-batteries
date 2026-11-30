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

// Everything under /auth is rate limited; the two routes worth guessing
// against are limited harder (CLAUDE.md section 7). The path matters: this
// router is mounted at the app root, so an unscoped `use` would meter every
// request the API serves.
authRouter.use('/auth', authLimiter)

authRouter.post(
  '/auth/signup',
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
  validate({ body: resetPasswordRequestSchema }),
  asyncHandler(resetPassword),
)

authRouter.post(
  '/auth/change-password',
  requireAuth,
  validate({ body: changePasswordRequestSchema }),
  asyncHandler(changePassword),
)
