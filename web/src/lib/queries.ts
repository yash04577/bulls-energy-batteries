import { queryOptions } from '@tanstack/react-query'
import type { ProductListQuery } from '@store/shared'
import { productService } from '@/services'

/**
 * Shared query options, so a route loader and the component that renders it
 * use the exact same key and fetcher. The loader primes the cache on the
 * server; the component reads it back out with `useQuery` and finds it already
 * there, both during SSR and after hydration.
 */
export const productQueries = {
  list: (query: ProductListQuery) =>
    queryOptions({
      queryKey: ['products', 'list', query],
      queryFn: () => productService.list(query),
    }),

  bySlug: (slug: string) =>
    queryOptions({
      queryKey: ['products', 'detail', slug],
      queryFn: () => productService.getBySlug(slug),
    }),

  /**
   * `category` is only a hint, so it is deliberately **not** part of the key:
   * it is derived from the slug, and both call sites already have the product
   * loaded. Passing it saves re-fetching the product just to read its
   * category; the loader and the component still share one cache entry.
   */
  related: (slug: string, limit = 4, category?: string) =>
    queryOptions({
      queryKey: ['products', 'related', slug, limit],
      queryFn: () => productService.listRelated(slug, limit, category),
    }),

  featured: (limit = 8) =>
    queryOptions({
      queryKey: ['products', 'featured', limit],
      queryFn: () => productService.listFeatured(limit),
    }),

  categories: () =>
    queryOptions({
      queryKey: ['categories'],
      queryFn: () => productService.listCategories(),
      // Categories barely change; no need to refetch them on every navigation.
      staleTime: 5 * 60_000,
    }),
}
