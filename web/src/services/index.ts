/**
 * The only data-access layer in the app. Components never call `fetch`
 * directly (CLAUDE.md section 5) — they go through these services, via
 * TanStack Query.
 *
 * Every body now calls the real API through `lib/api-client.ts`, which is the
 * single `fetch` call site in the app. The mock plumbing these used to share
 * is gone; `web/src/mocks` is kept on disk for future tests but nothing
 * imports it, so it does not reach the bundle.
 *
 * Payments go through the real Razorpay Checkout modal; `lib/razorpay.ts`
 * loads its script lazily, from the checkout flow only.
 */
export { authService } from './auth-service'
export { productService } from './product-service'
export { orderService } from './order-service'
export { paymentService, type CheckoutPrefill } from './payment-service'
export { adminService } from './admin-service'
export { supportService } from './support-service'
