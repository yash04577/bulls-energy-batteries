import { z } from 'zod'
import { addressInputSchema, addressSnapshotSchema } from './address'
import { cartItemSchema } from './cart'
import { currencySchema, idSchema, isoDateSchema, rupeesSchema } from './common'
import { slugSchema } from './product'

/* ------------------------------------------------------------------ */
/* Status                                                              */
/* ------------------------------------------------------------------ */

export const orderStatusSchema = z.enum([
  'pending',
  'paid',
  'shipped',
  'delivered',
  'cancelled',
  'failed',
  'refunded',
])

export type OrderStatus = z.infer<typeof orderStatusSchema>

/**
 * The only status moves an admin may make (CLAUDE.md section 6.7). The API
 * validates against this map and the admin UI builds its dropdown from it, so
 * the two cannot disagree. `paid` and `failed` are set by the payment flow,
 * never by an admin.
 *
 * Delivery is arranged manually, so `shipped` and `delivered` are simply the
 * admin recording what they did outside the app.
 */
export const ADMIN_ORDER_STATUS_TRANSITIONS = {
  pending: ['cancelled'],
  paid: ['shipped', 'cancelled', 'refunded'],
  shipped: ['delivered', 'cancelled'],
  delivered: ['refunded'],
  cancelled: [],
  failed: [],
  refunded: [],
} as const satisfies Record<OrderStatus, readonly OrderStatus[]>

export function canAdminTransition(from: OrderStatus, to: OrderStatus): boolean {
  return (ADMIN_ORDER_STATUS_TRANSITIONS[from] as readonly OrderStatus[]).includes(to)
}

/* ------------------------------------------------------------------ */
/* Order                                                               */
/* ------------------------------------------------------------------ */

/**
 * A line on an order. This is a snapshot taken at purchase time: renaming,
 * repricing or deleting the product later must not alter order history
 * (CLAUDE.md section 6.6).
 */
export const orderItemSchema = z.object({
  productId: idSchema,
  name: z.string().min(1).max(140),
  slug: slugSchema,
  /** Unit price in whole rupees, as it was when the order was placed. */
  price: rupeesSchema,
  image: z.url().optional(),
  quantity: z.number().int().min(1),
})

export type OrderItem = z.infer<typeof orderItemSchema>

export const orderSchema = z.object({
  id: idSchema,
  userId: idSchema,
  items: z.array(orderItemSchema).min(1),
  /**
   * Total charged, in whole rupees. Exactly the sum of item price × quantity —
   * there is no shipping charge or discount in the MVP. Always computed by
   * the server from DB prices, never taken from the client.
   */
  amount: rupeesSchema,
  currency: currencySchema,
  address: addressSnapshotSchema,
  status: orderStatusSchema,
  razorpayOrderId: z.string().optional(),
  razorpayPaymentId: z.string().optional(),
  paidAt: isoDateSchema.optional(),
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema.optional(),
})

export type Order = z.infer<typeof orderSchema>

/** An admin order row, which also carries who placed it. */
export const adminOrderSchema = orderSchema.extend({
  user: z
    .object({
      id: idSchema,
      name: z.string(),
      email: z.string(),
    })
    .nullable(),
})

export type AdminOrder = z.infer<typeof adminOrderSchema>

/* ------------------------------------------------------------------ */
/* Requests / responses                                                */
/* ------------------------------------------------------------------ */

/**
 * POST /orders. The client sends only what it is allowed to decide: which
 * products, how many, and where to ship. No prices, no totals.
 */
export const createOrderRequestSchema = z.object({
  items: z.array(cartItemSchema).min(1, 'Your cart is empty').max(50),
  address: addressInputSchema,
  /** Save this address to the profile for next time. */
  saveAddress: z.boolean().default(false),
})

export type CreateOrderRequest = z.infer<typeof createOrderRequestSchema>

/** Everything the frontend needs to open Razorpay Checkout. */
export const createOrderResponseSchema = z.object({
  orderId: idSchema,
  razorpayOrderId: z.string().min(1),
  amount: rupeesSchema,
  currency: currencySchema,
  /** Public Razorpay key id. Never the secret. */
  keyId: z.string().min(1),
})

export type CreateOrderResponse = z.infer<typeof createOrderResponseSchema>

/** GET /orders — the signed-in user's own order history. */
export const orderListQuerySchema = z.object({
  status: orderStatusSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(60).default(10),
})

export type OrderListQuery = z.infer<typeof orderListQuerySchema>

/** GET /admin/orders — all orders, searchable by order id or customer email. */
export const adminOrderListQuerySchema = orderListQuerySchema.extend({
  q: z.string().trim().max(120).optional(),
})

export type AdminOrderListQuery = z.infer<typeof adminOrderListQuerySchema>

/** PATCH /admin/orders/:id/status */
export const updateOrderStatusRequestSchema = z.object({
  status: orderStatusSchema,
})

export type UpdateOrderStatusRequest = z.infer<typeof updateOrderStatusRequestSchema>
