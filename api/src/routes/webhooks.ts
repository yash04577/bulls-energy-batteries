import express, { Router } from 'express'
import { razorpayWebhook } from '../controllers/payment-controller'
import { asyncHandler } from '../utils/async-handler'

/**
 * Route 18 — mounted ahead of the JSON body parser in app.ts.
 *
 * The signature is computed over the exact bytes Razorpay sent, so this route
 * needs them unparsed. `type: () => true` captures the body whatever content
 * type arrives with it: a webhook that silently fell through to the JSON
 * parser would fail every signature check, and the reason would not be obvious.
 */
export const webhooksRouter: Router = Router()

webhooksRouter.post(
  '/webhooks/razorpay',
  express.raw({ type: () => true, limit: '1mb' }),
  asyncHandler(razorpayWebhook),
)
