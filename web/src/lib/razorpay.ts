/**
 * Razorpay Checkout — the script loader and its types.
 *
 * Razorpay has no hosted redirect page like Stripe: `checkout.js` is a
 * modal that opens over our own page, so the script has to be on the page
 * before a payment can start. It is loaded lazily, from the checkout flow
 * only, so the rest of the site does not pay for a third-party script it
 * never uses.
 */

const SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js'

/**
 * Rupees → paise, for Razorpay and for nothing else.
 *
 * Our money is whole rupees everywhere, but Checkout's `amount` is in the
 * smallest currency unit, exactly like the server-side order API. Handing it
 * `998` for a ₹998 order would put ₹9.98 in front of the customer. This is
 * the frontend's half of that boundary; the API's half is the identical
 * constant in `api/src/services/razorpay.ts`.
 */
export const PAISE_PER_RUPEE = 100

/** What Checkout hands back on success; the server re-derives the signature. */
export interface RazorpaySuccess {
  razorpay_order_id: string
  razorpay_payment_id: string
  razorpay_signature: string
}

export interface RazorpayFailure {
  error?: {
    code?: string
    description?: string
    reason?: string
  }
}

export interface RazorpayOptions {
  key: string
  order_id: string
  /** In **paise**, not rupees — Razorpay's unit, not ours. */
  amount: number
  currency: string
  name: string
  description?: string
  prefill?: { name?: string; email?: string; contact?: string }
  notes?: Record<string, string>
  theme?: { color?: string }
  modal?: { ondismiss?: () => void }
  handler: (response: RazorpaySuccess) => void
}

interface RazorpayInstance {
  open: () => void
  close: () => void
  on: (event: 'payment.failed', handler: (failure: RazorpayFailure) => void) => void
}

type RazorpayConstructor = new (options: RazorpayOptions) => RazorpayInstance

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor
  }
}

/**
 * One in-flight load shared by every caller, so a double click or a remount
 * cannot inject the script twice.
 */
let pending: Promise<RazorpayConstructor> | null = null

export function loadRazorpay(): Promise<RazorpayConstructor> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Razorpay Checkout can only be opened in a browser.'))
  }
  if (window.Razorpay) return Promise.resolve(window.Razorpay)
  if (pending) return pending

  pending = new Promise<RazorpayConstructor>((resolve, reject) => {
    // A tag may already be on the page from an earlier attempt that is still
    // loading; reuse it rather than adding a second one.
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_SRC}"]`)
    const script = existing ?? document.createElement('script')

    const onLoad = () => {
      if (window.Razorpay) resolve(window.Razorpay)
      else reject(new Error('Razorpay Checkout loaded but did not initialise.'))
    }
    const onError = () => {
      // Let the next attempt retry instead of caching the failure forever.
      pending = null
      script.remove()
      reject(new Error('Could not load Razorpay Checkout. Check your connection and retry.'))
    }

    script.addEventListener('load', onLoad, { once: true })
    script.addEventListener('error', onError, { once: true })

    if (!existing) {
      script.src = SCRIPT_SRC
      script.async = true
      document.head.appendChild(script)
    }
  })

  return pending
}

/**
 * Thrown when the customer closes the modal without paying.
 *
 * This is not a failure: the order stays payable and they can try again, so
 * the UI says something different for it than it does for a decline.
 */
export class CheckoutDismissedError extends Error {
  constructor() {
    super('Payment was cancelled.')
    this.name = 'CheckoutDismissedError'
  }
}

/** Thrown when Razorpay reports the payment itself failed (declined card, etc). */
export class CheckoutFailedError extends Error {
  readonly reason: string | undefined
  constructor(failure: RazorpayFailure) {
    super(failure.error?.description ?? 'Your payment could not be completed.')
    this.name = 'CheckoutFailedError'
    this.reason = failure.error?.reason
  }
}
