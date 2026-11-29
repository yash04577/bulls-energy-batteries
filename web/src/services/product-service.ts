import type { ApiPaginated, Product, ProductListQuery } from '@store/shared'
import { ApiError } from '@/lib/api-error'
import { db, findProductBySlug } from './mock-db'
import { matchesQuery, mockDelay, paginate } from './mock-utils'

/**
 * Public catalogue reads. Signatures are final — Phase 3 swaps the bodies for
 * `apiClient` calls against routes 11–13 in shared/API.md.
 */

function sortProducts(rows: Product[], sort: ProductListQuery['sort']): Product[] {
  const sorted = [...rows]
  switch (sort) {
    case 'price_asc':
      return sorted.sort((a, b) => a.price - b.price)
    case 'price_desc':
      return sorted.sort((a, b) => b.price - a.price)
    case 'name_asc':
      return sorted.sort((a, b) => a.name.localeCompare(b.name))
    case 'newest':
    default:
      return sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }
}

export const productService = {
  /** GET /products — only active products, with search, filters and pagination. */
  async list(query: ProductListQuery): Promise<ApiPaginated<Product>> {
    await mockDelay()

    const filtered = db.products.filter((product) => {
      if (!product.isActive) return false
      if (!matchesQuery(query.q, product.name, product.description, product.category)) return false
      if (query.category && product.category !== query.category) return false
      if (query.minPrice !== undefined && product.price < query.minPrice) return false
      if (query.maxPrice !== undefined && product.price > query.maxPrice) return false
      return true
    })

    return paginate(sortProducts(filtered, query.sort), query.page, query.pageSize)
  },

  /** GET /products/:slug — 404 for unknown or inactive products. */
  async getBySlug(slug: string): Promise<Product> {
    await mockDelay()
    const product = findProductBySlug(slug)
    if (!product || !product.isActive) {
      throw new ApiError('NOT_FOUND', 'Product not found', 404)
    }
    return product
  },

  /** GET /categories — distinct categories across active products. */
  async listCategories(): Promise<string[]> {
    await mockDelay(150, 300)
    const categories = new Set(db.products.filter((p) => p.isActive).map((p) => p.category))
    return [...categories].sort((a, b) => a.localeCompare(b))
  },

  /**
   * Products in the same category, excluding the one being viewed.
   * Served by `GET /products?category=…` in Phase 3 rather than its own route.
   */
  async listRelated(slug: string, limit = 4): Promise<Product[]> {
    await mockDelay()
    const product = findProductBySlug(slug)
    if (!product) return []
    return db.products
      .filter((p) => p.isActive && p.category === product.category && p.id !== product.id)
      .slice(0, limit)
  },

  /**
   * Resolves cart lines. The cart stores only `{ productId, quantity }`, so
   * the UI needs this to show names and prices. Phase 3 uses
   * `GET /products?ids=…`; unknown ids are simply omitted, which is how a
   * deleted product disappears from a cart.
   */
  async listByIds(ids: string[]): Promise<Product[]> {
    await mockDelay(200, 400)
    if (ids.length === 0) return []
    // Phase 3: GET /products?ids=${ids.join(',')}
    const wanted = new Set(ids)
    return db.products.filter((p) => wanted.has(p.id))
  },

  /** Landing page rail: the newest active products. */
  async listFeatured(limit = 8): Promise<Product[]> {
    await mockDelay()
    return sortProducts(
      db.products.filter((p) => p.isActive),
      'newest',
    ).slice(0, limit)
  },
}
