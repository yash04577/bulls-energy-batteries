import type {
  ApiPaginated,
  CreateOrderRequest,
  CreateOrderResponse,
  Order,
  OrderItem,
  OrderListQuery,
} from '@store/shared'
import { ApiError } from '@/lib/api-error'
import { db, findProductById } from './mock-db'
import { mockDelay, newMockId, nowIso, paginate } from './mock-utils'

/**
 * User-facing orders. Signatures are final — Phase 3 swaps the bodies for
 * `apiClient` calls against routes 14–16 in shared/API.md.
 *
 * Note what `create` does **not** do: it never reads a price or total from the
 * request. Prices come from the catalogue, exactly as the real server will
 * take them from the DB.
 */
export const orderService = {
  /** POST /orders — creates a `pending` order and returns Razorpay handoff data. */
  async create(body: CreateOrderRequest, userId: string): Promise<CreateOrderResponse> {
    await mockDelay()

    const items: OrderItem[] = body.items.map((line) => {
      const product = findProductById(line.productId)
      if (!product) throw new ApiError('NOT_FOUND', 'A product in your cart no longer exists.', 404)
      if (!product.isActive) {
        throw new ApiError('PRODUCT_INACTIVE', `${product.name} is no longer available.`, 400)
      }
      if (!product.inStock) {
        throw new ApiError('OUT_OF_STOCK', `${product.name} is out of stock.`, 400)
      }

      return {
        productId: product.id,
        name: product.name,
        slug: product.slug,
        price: product.price,
        ...(product.images[0] ? { image: product.images[0].url } : {}),
        quantity: line.quantity,
      }
    })

    // Server-side total. No shipping, no discounts (CLAUDE.md section 5).
    const amount = items.reduce((sum, item) => sum + item.price * item.quantity, 0)

    const id = newMockId()
    const order: Order = {
      id,
      userId,
      items,
      amount,
      currency: 'INR',
      address: body.address,
      status: 'pending',
      razorpayOrderId: `order_MOCK${id.slice(-10)}`,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    }

    db.orders.unshift(order)

    return {
      orderId: order.id,
      razorpayOrderId: order.razorpayOrderId!,
      amount: order.amount,
      currency: 'INR',
      keyId: import.meta.env?.VITE_RAZORPAY_KEY_ID ?? 'rzp_test_mock',
    }
  },

  /** GET /orders — the signed-in user's own history, newest first. */
  async list(query: OrderListQuery, userId: string): Promise<ApiPaginated<Order>> {
    await mockDelay()
    const rows = db.orders
      .filter((o) => o.userId === userId)
      .filter((o) => (query.status ? o.status === query.status : true))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    return paginate(rows, query.page, query.pageSize)
  },

  /**
   * GET /orders/:id — own orders only. Someone else's order is a 404, not a
   * 403, so ids cannot be probed.
   */
  async getById(id: string, userId: string): Promise<Order> {
    await mockDelay()
    const order = db.orders.find((o) => o.id === id && o.userId === userId)
    if (!order) throw new ApiError('NOT_FOUND', 'Order not found', 404)
    return order
  },
}
