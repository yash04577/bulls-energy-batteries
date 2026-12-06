import type {
  AdminOrder,
  AdminOrderListQuery,
  AdminUser,
  AdminUserListQuery,
  ApiPaginated,
  CreateProductRequest,
  MessageResponse,
  Product,
  ProductListQuery,
  UpdateOrderStatusRequest,
  UpdateProductRequest,
  UploadImageResponse,
} from '@store/shared'
import { apiClient } from '@/lib/api-client'

/**
 * Admin endpoints — routes 20–28 in shared/API.md.
 *
 * Every path below sits behind `requireAuth` + `requireAdmin` on the API.
 * The frontend's route guards are UX only; this is where the real boundary
 * is enforced, so a non-admin reaching these gets a 403 regardless.
 */
export const adminService = {
  /* ------------------------------------------------------------ products */

  /**
   * GET /admin/products — includes inactive products, unlike the public list,
   * and its `q` is a substring match across name, slug and category.
   */
  async listProducts(query: ProductListQuery): Promise<ApiPaginated<Product>> {
    return apiClient.get<ApiPaginated<Product>>('/admin/products', {
      query: {
        q: query.q,
        category: query.category,
        minPrice: query.minPrice,
        maxPrice: query.maxPrice,
        sort: query.sort,
        page: query.page,
        pageSize: query.pageSize,
      },
    })
  },

  /** GET /admin/products/:id — the edit screen's loader. Returns inactive products too. */
  async getProduct(id: string): Promise<Product> {
    return apiClient.get<Product>(`/admin/products/${encodeURIComponent(id)}`)
  },

  /** POST /admin/products — the server derives `slug` from the name when omitted. */
  async createProduct(body: CreateProductRequest): Promise<Product> {
    return apiClient.post<Product>('/admin/products', { body })
  },

  /** PUT /admin/products/:id */
  async updateProduct(id: string, body: UpdateProductRequest): Promise<Product> {
    return apiClient.put<Product>(`/admin/products/${encodeURIComponent(id)}`, { body })
  },

  /** DELETE /admin/products/:id */
  async deleteProduct(id: string): Promise<MessageResponse> {
    return apiClient.delete<MessageResponse>(`/admin/products/${encodeURIComponent(id)}`)
  },

  /**
   * POST /admin/uploads — multipart, field `file`, images only, 5MB max.
   * The size and type are enforced by the API; the checks are not repeated
   * here, so the message a user sees is the one the server actually applied.
   */
  async uploadImage(file: File): Promise<UploadImageResponse> {
    const formData = new FormData()
    formData.append('file', file)
    return apiClient.post<UploadImageResponse>('/admin/uploads', { formData })
  },

  /* --------------------------------------------------------------- users */

  /** GET /admin/users — a User plus its order count. */
  async listUsers(query: AdminUserListQuery): Promise<ApiPaginated<AdminUser>> {
    return apiClient.get<ApiPaginated<AdminUser>>('/admin/users', {
      query: { q: query.q, role: query.role, page: query.page, pageSize: query.pageSize },
    })
  },

  /* -------------------------------------------------------------- orders */

  /** GET /admin/orders — `q` matches order id or customer email. */
  async listOrders(query: AdminOrderListQuery): Promise<ApiPaginated<AdminOrder>> {
    return apiClient.get<ApiPaginated<AdminOrder>>('/admin/orders', {
      query: {
        q: query.q,
        status: query.status,
        page: query.page,
        pageSize: query.pageSize,
      },
    })
  },

  /** GET /admin/orders/:id */
  async getOrder(id: string): Promise<AdminOrder> {
    return apiClient.get<AdminOrder>(`/admin/orders/${encodeURIComponent(id)}`)
  },

  /**
   * PATCH /admin/orders/:id/status — the API validates the move against
   * `ADMIN_ORDER_STATUS_TRANSITIONS`, the same map the dropdown is built
   * from, and answers 409 INVALID_STATUS_TRANSITION for anything else.
   */
  async updateOrderStatus(id: string, body: UpdateOrderStatusRequest): Promise<AdminOrder> {
    return apiClient.patch<AdminOrder>(`/admin/orders/${encodeURIComponent(id)}/status`, { body })
  },

  /**
   * GET /admin/orders/:id/invoice — the same tax invoice the customer gets,
   * for any order rather than only one's own.
   */
  async downloadOrderInvoice(id: string): Promise<Blob> {
    return apiClient.getBlob(`/admin/orders/${encodeURIComponent(id)}/invoice`)
  },
}
