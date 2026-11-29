/**
 * The only data-access layer in the app. Components never call `fetch`
 * directly (CLAUDE.md section 5) — they go through these services, via
 * TanStack Query.
 *
 * In Phase 1 the bodies return mock data with a 300–600ms delay. In Phase 3
 * only the bodies change; every signature here is already final.
 */
export { authService } from './auth-service'
export { productService } from './product-service'
export { orderService } from './order-service'
export { paymentService, type MockCheckoutOutcome } from './payment-service'
export { adminService } from './admin-service'
export { supportService } from './support-service'
