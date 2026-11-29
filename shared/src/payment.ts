import { z } from 'zod'
import { idSchema } from './common'
import { orderStatusSchema } from './order'

/**
 * POST /payments/verify.
 *
 * Field names are snake_case because these values come straight from the
 * Razorpay Checkout success handler and are passed through untouched.
 * The server recomputes the HMAC-SHA256 signature over
 * `${razorpay_order_id}|${razorpay_payment_id}` with the key secret and
 * compares it timing-safely (CLAUDE.md section 6.3).
 */
export const verifyPaymentRequestSchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
})

export type VerifyPaymentRequest = z.infer<typeof verifyPaymentRequestSchema>

export const verifyPaymentResponseSchema = z.object({
  orderId: idSchema,
  status: orderStatusSchema,
})

export type VerifyPaymentResponse = z.infer<typeof verifyPaymentResponseSchema>

/**
 * The webhook body is NOT validated into a strict schema before the signature
 * check: the raw bytes must be hashed exactly as received. This loose shape is
 * only used after `X-Razorpay-Signature` has been verified.
 */
export const razorpayWebhookEventSchema = z.object({
  /** Razorpay's event id, taken from the `x-razorpay-event-id` header. */
  event: z.string(),
  payload: z.record(z.string(), z.unknown()),
})

export type RazorpayWebhookEvent = z.infer<typeof razorpayWebhookEventSchema>

/** The webhook events we subscribe to. */
export const HANDLED_WEBHOOK_EVENTS = ['payment.captured', 'order.paid', 'payment.failed'] as const

export type HandledWebhookEvent = (typeof HANDLED_WEBHOOK_EVENTS)[number]
