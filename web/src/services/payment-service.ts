import type {
  CreateOrderResponse,
  VerifyPaymentRequest,
  VerifyPaymentResponse,
} from '@store/shared'
import { ApiError } from '@/lib/api-error'
import { db } from './mock-db'
import { mockDelay, nowIso } from './mock-utils'

/**
 * Payments. `verify` matches route 17 in shared/API.md and its signature is
 * final.
 *
 * `simulateCheckout` stands in for the Razorpay Checkout popup, which is only
 * integrated for real in Phase 3 (task 3.2). It is the one function here that
 * gets deleted rather than rewritten.
 */

export type MockCheckoutOutcome = 'success' | 'failure' | 'dismiss'

export const paymentService = {
  /**
   * Opens the payment popup. In Phase 1 it just waits 1.5s and reports the
   * requested outcome, so the success, failure and dismiss paths are all
   * clickable before Razorpay is wired in.
   */
  async simulateCheckout(
    handoff: CreateOrderResponse,
    outcome: MockCheckoutOutcome = 'success',
  ): Promise<VerifyPaymentRequest> {
    await new Promise((resolve) => setTimeout(resolve, 1500))

    if (outcome === 'dismiss') {
      throw new ApiError('ORDER_NOT_PAYABLE', 'Payment was cancelled.', 400)
    }
    if (outcome === 'failure') {
      throw new ApiError('PAYMENT_GATEWAY_ERROR', 'Your payment could not be completed.', 502)
    }

    return {
      razorpay_order_id: handoff.razorpayOrderId,
      razorpay_payment_id: `pay_MOCK${handoff.orderId.slice(-10)}`,
      razorpay_signature: `sig_MOCK${handoff.orderId.slice(-10)}`,
    }
  },

  /** POST /payments/verify — marks the order paid once the signature checks out. */
  async verify(body: VerifyPaymentRequest): Promise<VerifyPaymentResponse> {
    await mockDelay()

    const order = db.orders.find((o) => o.razorpayOrderId === body.razorpay_order_id)
    if (!order) throw new ApiError('NOT_FOUND', 'Order not found', 404)

    // Idempotent, exactly like the real service function shared with the webhook.
    if (order.status === 'pending') {
      order.status = 'paid'
      order.razorpayPaymentId = body.razorpay_payment_id
      order.paidAt = nowIso()
      order.updatedAt = nowIso()
    }

    return { orderId: order.id, status: order.status }
  },
}
