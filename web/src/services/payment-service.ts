import type {
  CreateOrderResponse,
  VerifyPaymentRequest,
  VerifyPaymentResponse,
} from '@store/shared'
import { apiClient } from '@/lib/api-client'
import { ApiError } from '@/lib/api-error'

/**
 * Payments. `verify` is route 17 in shared/API.md and is now the real call.
 *
 * `simulateCheckout` still stands in for the Razorpay Checkout popup — task
 * 3.2 replaces it with the real `checkout.js` modal and deletes it. Until
 * then the order it pays for is a real one, but the signature it returns is
 * fake, so `verify` will answer `INVALID_SIGNATURE`.
 */

export type MockCheckoutOutcome = 'success' | 'failure' | 'dismiss'

export const paymentService = {
  /**
   * Stand-in for the payment popup: waits 1.5s and reports the requested
   * outcome, so the success, failure and dismiss paths stay clickable until
   * Razorpay Checkout is wired in.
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
    return apiClient.post<VerifyPaymentResponse>('/payments/verify', { body })
  },
}
