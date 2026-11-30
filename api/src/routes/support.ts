import { Router } from 'express'
import { supportMessageRequestSchema } from '@store/shared'
import { createSupportMessage } from '../controllers/support-controller'
import { optionalAuth } from '../middleware/require-auth'
import { supportLimiter } from '../middleware/rate-limit'
import { validate } from '../middleware/validate'
import { asyncHandler } from '../utils/async-handler'

/** Route 19: the public contact form. */
export const supportRouter: Router = Router()

supportRouter.post(
  '/support',
  supportLimiter,
  optionalAuth,
  validate({ body: supportMessageRequestSchema }),
  asyncHandler(createSupportMessage),
)
