import type { ApiPaginated, ProductSort } from '@store/shared'

/** Builds the paginated envelope: `{ data, page, pageSize, total }`. */
export function paginated<T>(
  data: T[],
  page: number,
  pageSize: number,
  total: number,
): ApiPaginated<T> {
  return { data, page, pageSize, total }
}

/** How many documents to skip for a 1-based page. */
export function skipFor(page: number, pageSize: number): number {
  return (page - 1) * pageSize
}

/**
 * Escapes a user-supplied string for use inside a regular expression.
 *
 * Admin search runs `q` as a regex, and `q` comes from a text box. Without
 * this, a search for "c++" is a syntax error and a search for "(a|b){1000}"
 * is a way to pin a CPU (CLAUDE.md section 7).
 */
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** A case-insensitive "contains" matcher for admin search fields. */
export function containsRegex(value: string): RegExp {
  return new RegExp(escapeRegex(value), 'i')
}

/**
 * Turns a product name into a URL slug matching `slugSchema`: lowercase,
 * alphanumeric, hyphen separated.
 */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** Maps a `ProductListQuery.sort` value onto a Mongo sort spec. */
export function productSortSpec(sort: ProductSort): Record<string, 1 | -1> {
  switch (sort) {
    case 'price_asc':
      return { price: 1 }
    case 'price_desc':
      return { price: -1 }
    case 'name_asc':
      return { name: 1 }
    case 'newest':
    default:
      return { createdAt: -1 }
  }
}

/** The `minPrice` / `maxPrice` half of a product filter, in rupees. */
export function priceRangeFilter(options: {
  minPrice?: number
  maxPrice?: number
}): Record<string, unknown> {
  if (options.minPrice === undefined && options.maxPrice === undefined) return {}

  return {
    price: {
      ...(options.minPrice === undefined ? {} : { $gte: options.minPrice }),
      ...(options.maxPrice === undefined ? {} : { $lte: options.maxPrice }),
    },
  }
}
