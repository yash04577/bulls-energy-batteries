import type {
  CreateOrderResponse,
  VerifyPaymentRequest,
  VerifyPaymentResponse,
} from '@store/shared'
import { apiClient } from '@/lib/api-client'
import {
  CheckoutDismissedError,
  CheckoutFailedError,
  loadRazorpay,
  PAISE_PER_RUPEE,
  type RazorpayFailure,
  type RazorpaySuccess,
} from '@/lib/razorpay'

/**
 * Payments — route 17 in shared/API.md, plus the Razorpay Checkout modal.
 *
 * `verify` is the fast path, not the authority: the webhook is the source of
 * truth and may be what actually completes an order, so callers poll the
 * order afterwards rather than trusting this alone.
 */

export interface CheckoutPrefill {
  name?: string | undefined
  email?: string | undefined
  contact?: string | undefined
}

export const paymentService = {
  /**
   * Opens Razorpay Checkout and resolves with the three fields the server
   * needs to verify the signature.
   *
   * Rejects with `CheckoutDismissedError` if the customer closed the modal —
   * their order is untouched and still payable — or `CheckoutFailedError` if
   * Razorpay declined the payment. Those two mean different things to a
   * customer, so they are different errors.
   */
  async openCheckout(
    handoff: CreateOrderResponse,
    prefill: CheckoutPrefill = {},
  ): Promise<RazorpaySuccess> {
    const Razorpay = await loadRazorpay()

    return new Promise<RazorpaySuccess>((resolve, reject) => {
      // `ondismiss` fires after a success or failure too, so once one of the
      // other callbacks has settled the promise, dismissal is just the modal
      // closing and must not overwrite the outcome.
      let settled = false
      const settle = (fn: () => void) => {
        if (settled) return
        settled = true
        fn()
      }

      const checkout = new Razorpay({
        key: handoff.keyId,
        order_id: handoff.razorpayOrderId,
        // `handoff.amount` is whole rupees; Checkout wants paise.
        amount: handoff.amount * PAISE_PER_RUPEE,
        currency: handoff.currency,
        name: 'Bulls Energy',
        description: `Order ${handoff.orderId}`,
        ...(prefill.name || prefill.email || prefill.contact
          ? {
              prefill: {
                ...(prefill.name ? { name: prefill.name } : {}),
                ...(prefill.email ? { email: prefill.email } : {}),
                ...(prefill.contact ? { contact: prefill.contact } : {}),
              },
            }
          : {}),
        notes: { orderId: handoff.orderId },
        modal: {
          ondismiss: () => settle(() => reject(new CheckoutDismissedError())),
        },
        handler: (response: RazorpaySuccess) => settle(() => resolve(response)),
      })

      checkout.on('payment.failed', (failure: RazorpayFailure) => {
        settle(() => reject(new CheckoutFailedError(failure)))
      })

      checkout.open()
    })
  },

  /** POST /payments/verify — marks the order paid once the signature checks out. */
  async verify(body: VerifyPaymentRequest): Promise<VerifyPaymentResponse> {
    return apiClient.post<VerifyPaymentResponse>('/payments/verify', { body })
  },
}
