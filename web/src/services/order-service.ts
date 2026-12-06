import type {
  ApiPaginated,
  CreateOrderRequest,
  CreateOrderResponse,
  Order,
  OrderListQuery,
} from '@store/shared'
import { apiClient } from '@/lib/api-client'

/**
 * User-facing orders — routes 14–16 in shared/API.md.
 *
 * There is no `userId` argument anywhere here: the API reads the user from
 * the JWT, and `GET /orders/:id` answers 404 rather than 403 for someone
 * else's order so ids cannot be probed.
 *
 * Note what `create` does **not** send: no price and no total. The server
 * computes `amount` from database prices and ignores anything else.
 */
export const orderService = {
  /** POST /orders — creates a `pending` order and returns the Razorpay handoff. */
  async create(body: CreateOrderRequest): Promise<CreateOrderResponse> {
    return apiClient.post<CreateOrderResponse>('/orders', { body })
  },

  /** GET /orders — the signed-in user's own history, newest first. */
  async list(query: OrderListQuery): Promise<ApiPaginated<Order>> {
    return apiClient.get<ApiPaginated<Order>>('/orders', {
      query: { status: query.status, page: query.page, pageSize: query.pageSize },
    })
  },

  /** GET /orders/:id — own orders only. */
  async getById(id: string): Promise<Order> {
    return apiClient.get<Order>(`/orders/${encodeURIComponent(id)}`)
  },

  /**
   * GET /orders/:id/payment — reopens Checkout for an order that was created
   * but never paid, reusing its existing Razorpay order rather than placing a
   * second one. Answers `409 ORDER_NOT_PAYABLE` once the order has moved on.
   */
  async getPaymentHandoff(id: string): Promise<CreateOrderResponse> {
    return apiClient.get<CreateOrderResponse>(`/orders/${encodeURIComponent(id)}/payment`)
  },

  /**
   * GET /orders/:id/invoice — the GST tax invoice as a PDF.
   *
   * Returns the bytes rather than a URL: the route needs the bearer token, and
   * a token in a query string would end up in logs and browser history.
   * Answers `409 INVOICE_NOT_AVAILABLE` before the order has been paid for.
   */
  async downloadInvoice(id: string): Promise<Blob> {
    return apiClient.getBlob(`/orders/${encodeURIComponent(id)}/invoice`)
  },
}
