import type { Request, Response } from 'express'
import {
  HANDLED_WEBHOOK_EVENTS,
  razorpayWebhookEventSchema,
  type ApiSuccess,
  type VerifyPaymentRequest,
  type VerifyPaymentResponse,
} from '@store/shared'
import { logger } from '../config/logger'
import { currentUser } from '../middleware/require-auth'
import { validBody } from '../middleware/validate'
import { OrderModel } from '../models/order'
import { markOrderFailed, markOrderPaid } from '../services/payment-service'
import { isValidPaymentSignature, isValidWebhookSignature } from '../services/razorpay'
import { AppError, notFound } from '../utils/app-error'

/** Routes 17–18 in shared/API.md. */

/**
 * POST /payments/verify
 *
 * The browser's report that Checkout succeeded. It is not trusted on its own:
 * the signature proves Razorpay produced these ids, and the order must belong
 * to the caller.
 *
 * This is the fast path, not the authoritative one — the webhook will complete
 * the order anyway if the customer closes the tab before this runs.
 */
export async function verifyPayment(req: Request, res: Response): Promise<void> {
  const body = validBody<VerifyPaymentRequest>(req)
  const user = currentUser(req)

  // Checked before anything is looked up: an unsigned request should not reach
  // the database at all.
  const signatureValid = isValidPaymentSignature({
    razorpayOrderId: body.razorpay_order_id,
    razorpayPaymentId: body.razorpay_payment_id,
    signature: body.razorpay_signature,
  })

  if (!signatureValid) {
    logger.warn(
      { userId: user._id.toString(), razorpayOrderId: body.razorpay_order_id },
      'Rejected a payment verification with an invalid signature',
    )
    throw new AppError(400, 'INVALID_SIGNATURE', 'We could not verify that payment.')
  }

  // Scoped to the caller, so one customer cannot confirm another's order.
  const order = await OrderModel.findOne({
    razorpayOrderId: body.razorpay_order_id,
    user: user._id,
  })

  if (!order) throw notFound('That order does not exist.')

  const result = await markOrderPaid({
    orderId: order._id,
    razorpayPaymentId: body.razorpay_payment_id,
  })

  if (!result) throw notFound('That order does not exist.')

  // Calling this twice is a success both times: the second call reports the
  // state the first one left behind.
  const response: ApiSuccess<VerifyPaymentResponse> = {
    data: { orderId: result.order._id.toString(), status: result.order.status },
  }
  res.status(200).json(response)
}

/* ------------------------------------------------------------------ */
/* Webhook                                                             */
/* ------------------------------------------------------------------ */

/** The slice of a Razorpay event this app reads. */
interface RazorpayWebhookBody {
  event?: string
  payload?: {
    payment?: { entity?: { id?: string; order_id?: string } }
    order?: { entity?: { id?: string } }
  }
}

function isHandledEvent(event: string): boolean {
  return (HANDLED_WEBHOOK_EVENTS as readonly string[]).includes(event)
}

/**
 * POST /webhooks/razorpay — the source of truth (CLAUDE.md section 6.4).
 *
 * Mounted with `express.raw` ahead of the JSON parser, because the signature
 * covers the exact bytes Razorpay sent. Re-serialising parsed JSON would
 * change the spacing and key order, and the digest would no longer match.
 *
 * Once the signature checks out this always answers 200, including for events
 * it ignores and orders it cannot find: any other status makes Razorpay retry,
 * and retrying will not fix an order that does not exist here.
 */
export async function razorpayWebhook(req: Request, res: Response): Promise<void> {
  const rawBody = req.body

  if (!Buffer.isBuffer(rawBody)) {
    // Means the raw parser is not mounted ahead of the JSON one.
    throw new Error('The Razorpay webhook did not receive a raw body')
  }

  const signature = req.get('x-razorpay-signature')

  if (!signature || !isValidWebhookSignature(rawBody, signature)) {
    logger.warn('Rejected a Razorpay webhook with an invalid signature')
    throw new AppError(400, 'INVALID_SIGNATURE', 'Invalid webhook signature.')
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(rawBody.toString('utf8'))
  } catch {
    // Correctly signed but not JSON. Retrying will not help.
    logger.error('A signed Razorpay webhook carried a body that is not JSON')
    res.status(200).json({ received: true })
    return
  }

  // Checked only now: the signature is verified against the raw bytes, so
  // nothing may be parsed or reshaped before that passes.
  const envelope = razorpayWebhookEventSchema.safeParse(parsed)
  if (!envelope.success) {
    logger.error('A signed Razorpay webhook did not match the expected event shape')
    res.status(200).json({ received: true })
    return
  }

  const body = parsed as RazorpayWebhookBody

  const event = envelope.data.event
  /** Razorpay's own id for this delivery; what makes a redelivery recognisable. */
  const eventId = req.get('x-razorpay-event-id') ?? undefined

  if (!isHandledEvent(event)) {
    logger.debug({ event }, 'Ignoring an unhandled Razorpay event')
    res.status(200).json({ received: true })
    return
  }

  const payment = body.payload?.payment?.entity
  const razorpayOrderId = payment?.order_id ?? body.payload?.order?.entity?.id

  if (!razorpayOrderId) {
    logger.error({ event, eventId }, 'A Razorpay event carried no order id')
    res.status(200).json({ received: true })
    return
  }

  const order = await OrderModel.findOne({ razorpayOrderId }).select('_id')

  if (!order) {
    // An order from another environment pointed at this webhook, most likely.
    logger.warn({ event, eventId, razorpayOrderId }, 'Webhook for an unknown order')
    res.status(200).json({ received: true })
    return
  }

  if (event === 'payment.failed') {
    await markOrderFailed({ orderId: order._id, ...(eventId ? { eventId } : {}) })
  } else {
    // payment.captured and order.paid both mean the same thing here, and both
    // go through the one function `/payments/verify` uses.
    await markOrderPaid({
      orderId: order._id,
      ...(payment?.id ? { razorpayPaymentId: payment.id } : {}),
      ...(eventId ? { eventId } : {}),
    })
  }

  res.status(200).json({ received: true })
}
