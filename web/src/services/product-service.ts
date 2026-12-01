import type { ApiPaginated, Product, ProductListQuery } from '@store/shared'
import { apiClient } from '@/lib/api-client'

/**
 * Public catalogue reads — routes 11–13 in shared/API.md.
 *
 * These are the only service calls that also run during SSR, so they go out
 * anonymously: the routes need no token, and the server has none to send.
 */

async function getProductBySlug(slug: string): Promise<Product> {
  return apiClient.get<Product>(`/products/${encodeURIComponent(slug)}`, { anonymous: true })
}

export const productService = {
  /** GET /products — only active products, with search, filters and pagination. */
  async list(query: ProductListQuery): Promise<ApiPaginated<Product>> {
    return apiClient.get<ApiPaginated<Product>>('/products', {
      query: {
        q: query.q,
        category: query.category,
        minPrice: query.minPrice,
        maxPrice: query.maxPrice,
        sort: query.sort,
        page: query.page,
        pageSize: query.pageSize,
      },
      anonymous: true,
    })
  },

  /** GET /products/:slug — 404 for unknown or inactive products. */
  getBySlug: getProductBySlug,

  /** GET /categories — distinct categories across active products. */
  async listCategories(): Promise<string[]> {
    return apiClient.get<string[]>('/categories', { anonymous: true })
  },

  /**
   * Products in the same category, excluding the one being viewed. Served by
   * `GET /products?category=…` rather than a route of its own.
   *
   * `category` is optional only so the signature stays backwards compatible:
   * both call sites already have the product loaded and pass it, which saves
   * re-fetching the product just to learn its category.
   */
  async listRelated(slug: string, limit = 4, category?: string): Promise<Product[]> {
    const resolved = category ?? (await getProductBySlug(slug)).category

    // One extra row, because the product being viewed is in its own category
    // and gets filtered out below.
    const { data } = await apiClient.get<ApiPaginated<Product>>('/products', {
      query: { category: resolved, sort: 'newest', pageSize: limit + 1 },
      anonymous: true,
    })

    return data.filter((product) => product.slug !== slug).slice(0, limit)
  },

  /**
   * Resolves cart lines. The cart stores only `{ productId, quantity }`, so
   * the UI needs this to show names and prices. `?ids=` returns the products
   * in the order asked for and simply omits ids that no longer resolve, which
   * is how a deleted or deactivated product drops out of a stale cart.
   */
  async listByIds(ids: string[]): Promise<Product[]> {
    if (ids.length === 0) return []
    const { data } = await apiClient.get<ApiPaginated<Product>>('/products', {
      query: { ids: ids.join(',') },
      anonymous: true,
    })
    return data
  },

  /** Landing page rail: the newest active products. */
  async listFeatured(limit = 8): Promise<Product[]> {
    const { data } = await apiClient.get<ApiPaginated<Product>>('/products', {
      query: { sort: 'newest', pageSize: limit },
      anonymous: true,
    })
    return data
  },
}
