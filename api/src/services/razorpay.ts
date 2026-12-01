import crypto from 'node:crypto'
import Razorpay from 'razorpay'
import { CURRENCY } from '@store/shared'
import { env } from '../config/env'
import { AppError } from '../utils/app-error'

/**
 * Razorpay, split in two halves on purpose:
 *
 * - `createRazorpayOrder` talks to Razorpay over the network, and is the only
 *   part the tests mock.
 * - the signature checks below are pure functions of their inputs, so the
 *   tests exercise the real HMAC rather than a stub of it. Signature
 *   verification is the whole security boundary of this flow; a test against
 *   a mocked version of it would prove nothing.
 */

const client = new Razorpay({
  key_id: env.RAZORPAY_KEY_ID,
  key_secret: env.RAZORPAY_KEY_SECRET,
})

export interface CreatedRazorpayOrder {
  id: string
  amount: number
  currency: string
}

/**
 * Rupees → paise, for Razorpay and for nothing else.
 *
 * Razorpay's API takes `amount` in the smallest currency unit, so this is the
 * one boundary in the system where our whole-rupee amounts are converted. It
 * lives here, next to the call that needs it, so no caller has to remember.
 */
export const PAISE_PER_RUPEE = 100

/**
 * Creates the Razorpay order the frontend's Checkout opens against.
 *
 * `receipt` is our own order id, which is what lets a payment in the Razorpay
 * dashboard be traced back to an order here.
 */
export async function createRazorpayOrder(options: {
  /** Whole rupees, as stored. Converted to paise for Razorpay below. */
  amountInRupees: number
  receipt: string
}): Promise<CreatedRazorpayOrder> {
  try {
    const order = await client.orders.create({
      amount: options.amountInRupees * PAISE_PER_RUPEE,
      currency: CURRENCY,
      receipt: options.receipt,
    })

    return {
      id: order.id,
      // Razorpay echoes paise back; converted so callers only ever see rupees.
      amount: Number(order.amount) / PAISE_PER_RUPEE,
      currency: order.currency,
    }
  } catch (err) {
    throw new AppError(
      502,
      'PAYMENT_GATEWAY_ERROR',
      'We could not reach the payment provider. Please try again.',
      { cause: err instanceof Error ? err.message : String(err) },
    )
  }
}

/**
 * Compares two signatures without leaking, through how long it takes, how much
 * of a forged signature was correct.
 *
 * `timingSafeEqual` throws on mismatched lengths, so that is checked first.
 * The length of a hex HMAC digest is fixed and public, so returning early on
 * it gives nothing away.
 */
function signaturesMatch(expected: string, received: string): boolean {
  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(received, 'utf8')

  if (a.length !== b.length) return false

  return crypto.timingSafeEqual(a, b)
}

function hmacHex(payload: string | Buffer, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex')
}

/**
 * Verifies the signature Razorpay Checkout hands the browser on success.
 *
 * Signed with the **key secret** over `<order_id>|<payment_id>`.
 */
export function isValidPaymentSignature(options: {
  razorpayOrderId: string
  razorpayPaymentId: string
  signature: string
}): boolean {
  const expected = hmacHex(
    `${options.razorpayOrderId}|${options.razorpayPaymentId}`,
    env.RAZORPAY_KEY_SECRET,
  )

  return signaturesMatch(expected, options.signature)
}

/**
 * Verifies a webhook.
 *
 * Signed with the **webhook secret** — a different secret from the one above —
 * over the raw request body. It has to be the exact bytes received: re-encoding
 * parsed JSON would reorder or respace it and the digest would not match.
 */
export function isValidWebhookSignature(rawBody: Buffer, signature: string): boolean {
  const expected = hmacHex(rawBody, env.RAZORPAY_WEBHOOK_SECRET)

  return signaturesMatch(expected, signature)
}
