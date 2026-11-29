import {
  canAdminTransition,
  type AdminOrder,
  type AdminOrderListQuery,
  type AdminUser,
  type AdminUserListQuery,
  type ApiPaginated,
  type CreateProductRequest,
  type MessageResponse,
  type Product,
  type ProductListQuery,
  type UpdateOrderStatusRequest,
  type UpdateProductRequest,
  type UploadImageResponse,
} from '@store/shared'
import { ApiError } from '@/lib/api-error'
import { db, findUserById } from './mock-db'
import { matchesQuery, mockDelay, newMockId, nowIso, paginate } from './mock-utils'

/**
 * Admin endpoints. Signatures are final — Phase 3 swaps the bodies for
 * `apiClient` calls against routes 20–28 in shared/API.md.
 */

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function toAdminOrder(order: AdminOrder | (typeof db.orders)[number]): AdminOrder {
  const user = findUserById(order.userId)
  return {
    ...order,
    user: user ? { id: user.id, name: user.name, email: user.email } : null,
  }
}

export const adminService = {
  /* ------------------------------------------------------------ products */

  /** GET /admin/products — includes inactive products, unlike the public list. */
  async listProducts(query: ProductListQuery): Promise<ApiPaginated<Product>> {
    await mockDelay()
    const rows = db.products
      .filter((p) => matchesQuery(query.q, p.name, p.slug, p.category))
      .filter((p) => (query.category ? p.category === query.category : true))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    return paginate(rows, query.page, query.pageSize)
  },

  async getProduct(id: string): Promise<Product> {
    await mockDelay()
    const product = db.products.find((p) => p.id === id)
    if (!product) throw new ApiError('NOT_FOUND', 'Product not found', 404)
    return product
  },

  /** POST /admin/products — slug derived from the name when omitted. */
  async createProduct(body: CreateProductRequest): Promise<Product> {
    await mockDelay()
    const slug = body.slug?.trim() || slugify(body.name)

    if (db.products.some((p) => p.slug === slug)) {
      throw new ApiError('SLUG_TAKEN', 'Another product is already using this slug.', 409)
    }

    const product: Product = {
      id: newMockId(),
      name: body.name,
      slug,
      description: body.description,
      price: body.price,
      ...(body.compareAtPrice === undefined ? {} : { compareAtPrice: body.compareAtPrice }),
      category: body.category,
      images: body.images,
      inStock: body.inStock,
      isActive: body.isActive,
      createdAt: nowIso(),
    }

    db.products.unshift(product)
    return product
  },

  /** PUT /admin/products/:id */
  async updateProduct(id: string, body: UpdateProductRequest): Promise<Product> {
    await mockDelay()
    const index = db.products.findIndex((p) => p.id === id)
    if (index < 0) throw new ApiError('NOT_FOUND', 'Product not found', 404)

    const slug = body.slug?.trim() || (body.name ? slugify(body.name) : db.products[index]!.slug)
    if (db.products.some((p) => p.slug === slug && p.id !== id)) {
      throw new ApiError('SLUG_TAKEN', 'Another product is already using this slug.', 409)
    }

    const updated: Product = { ...db.products[index]!, ...body, slug, id }
    db.products[index] = updated
    return updated
  },

  /** DELETE /admin/products/:id */
  async deleteProduct(id: string): Promise<MessageResponse> {
    await mockDelay()
    const index = db.products.findIndex((p) => p.id === id)
    if (index < 0) throw new ApiError('NOT_FOUND', 'Product not found', 404)
    db.products.splice(index, 1)
    return { message: 'Product deleted.' }
  },

  /** POST /admin/uploads — real Cloudinary upload in Phase 3. */
  async uploadImage(file: File): Promise<UploadImageResponse> {
    await mockDelay(600, 1200)

    if (!file.type.startsWith('image/')) {
      throw new ApiError('UNSUPPORTED_FILE_TYPE', 'Please upload an image file.', 400)
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new ApiError('FILE_TOO_LARGE', 'That image is too large. The limit is 5MB.', 400)
    }

    const id = newMockId()
    return {
      url: `https://picsum.photos/seed/${id}/800/800`,
      publicId: `store/products/${id}`,
    }
  },

  /* --------------------------------------------------------------- users */

  /** GET /admin/users — a User plus its order count. */
  async listUsers(query: AdminUserListQuery): Promise<ApiPaginated<AdminUser>> {
    await mockDelay()
    const rows: AdminUser[] = db.users
      .filter((u) => matchesQuery(query.q, u.name, u.email))
      .filter((u) => (query.role ? u.role === query.role : true))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((u) => ({ ...u, orderCount: db.orders.filter((o) => o.userId === u.id).length }))
    return paginate(rows, query.page, query.pageSize)
  },

  /* -------------------------------------------------------------- orders */

  /** GET /admin/orders — `q` matches order id or customer email. */
  async listOrders(query: AdminOrderListQuery): Promise<ApiPaginated<AdminOrder>> {
    await mockDelay()
    const rows = db.orders
      .map(toAdminOrder)
      .filter((o) => (query.status ? o.status === query.status : true))
      .filter((o) => matchesQuery(query.q, o.id, o.user?.email ?? '', o.user?.name ?? ''))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    return paginate(rows, query.page, query.pageSize)
  },

  /** GET /admin/orders/:id */
  async getOrder(id: string): Promise<AdminOrder> {
    await mockDelay()
    const order = db.orders.find((o) => o.id === id)
    if (!order) throw new ApiError('NOT_FOUND', 'Order not found', 404)
    return toAdminOrder(order)
  },

  /** PATCH /admin/orders/:id/status — only the transitions shared allows. */
  async updateOrderStatus(id: string, body: UpdateOrderStatusRequest): Promise<AdminOrder> {
    await mockDelay()
    const order = db.orders.find((o) => o.id === id)
    if (!order) throw new ApiError('NOT_FOUND', 'Order not found', 404)

    if (!canAdminTransition(order.status, body.status)) {
      throw new ApiError(
        'INVALID_STATUS_TRANSITION',
        `An order cannot move from ${order.status} to ${body.status}.`,
        409,
      )
    }

    order.status = body.status
    order.updatedAt = nowIso()
    return toAdminOrder(order)
  },
}
