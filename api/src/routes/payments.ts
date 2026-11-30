import { Router } from 'express'
import { verifyPaymentRequestSchema } from '@store/shared'
import { verifyPayment } from '../controllers/payment-controller'
import { requireAuth } from '../middleware/require-auth'
import { validate } from '../middleware/validate'
import { asyncHandler } from '../utils/async-handler'

/** Route 17. The webhook (18) is mounted separately — it needs the raw body. */
export const paymentsRouter: Router = Router()

paymentsRouter.post(
  '/payments/verify',
  requireAuth,
  validate({ body: verifyPaymentRequestSchema }),
  asyncHandler(verifyPayment),
)
