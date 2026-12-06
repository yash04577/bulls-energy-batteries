import { z } from 'zod'
import { idSchema, isoDateSchema, rupeesSchema } from './common'
import { DEFAULT_GST_RATE, DEFAULT_HSN_CODE, gstRateSchema, hsnCodeSchema } from './gst'

export const productImageSchema = z.object({
  url: z.url(),
  /** Cloudinary public id, needed to delete the image later. */
  publicId: z.string().min(1),
  alt: z.string().max(200).optional(),
})

export type ProductImage = z.infer<typeof productImageSchema>

export const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(140)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug may contain lowercase letters, numbers and hyphens')

export const productSchema = z.object({
  id: idSchema,
  name: z.string().trim().min(2).max(140),
  slug: slugSchema,
  description: z.string().trim().min(1).max(5000),
  /**
   * Selling price in whole rupees, **excluding GST**. Tax is added on top at
   * checkout, so this is not what the customer pays — see `gst.ts`.
   */
  price: rupeesSchema,
  /** Tariff heading, printed on the invoice. Mandatory under GST. */
  hsnCode: hsnCodeSchema.default(DEFAULT_HSN_CODE),
  /** GST slab this product is taxed at, as a whole percentage. */
  gstRate: gstRateSchema.default(DEFAULT_GST_RATE),
  /** Optional struck-through "was" price, in whole rupees. */
  compareAtPrice: rupeesSchema.optional(),
  category: z.string().trim().min(1).max(80),
  images: z.array(productImageSchema).default([]),
  /**
   * Availability is a simple flag the admin toggles — we do not track stock
   * counts, so nothing is decremented when an order is paid.
   */
  inStock: z.boolean(),
  /** Hidden from the storefront entirely when false. */
  isActive: z.boolean(),
  createdAt: isoDateSchema,
})

export type Product = z.infer<typeof productSchema>

/* ------------------------------------------------------------------ */
/* Public list query                                                   */
/* ------------------------------------------------------------------ */

export const productSortSchema = z.enum(['newest', 'price_asc', 'price_desc', 'name_asc'])
export type ProductSort = z.infer<typeof productSortSchema>

/**
 * GET /products query string. Every value arrives as a string, so numbers are
 * coerced. All filters are optional; defaults give the plain first page.
 */
export const productListQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  /**
   * Comma-separated product ids. Used by the cart to resolve the lines it
   * stores as `{ productId, quantity }`, so it can show names and prices
   * without a round trip per item. When present the other filters are
   * ignored and ids that do not exist are simply omitted from the result —
   * which is how a deleted product drops out of a stale cart.
   */
  ids: z.string().max(2000).optional(),
  category: z.string().trim().max(80).optional(),
  minPrice: z.coerce.number().int().nonnegative().optional(),
  maxPrice: z.coerce.number().int().nonnegative().optional(),
  sort: productSortSchema.default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(60).default(12),
})

export type ProductListQuery = z.infer<typeof productListQuerySchema>

/* ------------------------------------------------------------------ */
/* Admin write bodies                                                  */
/* ------------------------------------------------------------------ */

/**
 * Admin create body. `id` and `createdAt` are server-owned and deliberately
 * absent so they cannot be mass-assigned. Slug is optional — the server
 * derives it from the name when omitted.
 */
export const createProductRequestSchema = z.object({
  name: productSchema.shape.name,
  slug: slugSchema.optional(),
  description: productSchema.shape.description,
  price: rupeesSchema,
  compareAtPrice: rupeesSchema.optional(),
  hsnCode: hsnCodeSchema.default(DEFAULT_HSN_CODE),
  gstRate: gstRateSchema.default(DEFAULT_GST_RATE),
  category: productSchema.shape.category,
  images: z.array(productImageSchema).default([]),
  inStock: z.boolean().default(true),
  isActive: z.boolean().default(true),
})

export type CreateProductRequest = z.infer<typeof createProductRequestSchema>

/** Admin update body: any subset of the create body. */
export const updateProductRequestSchema = createProductRequestSchema.partial()

export type UpdateProductRequest = z.infer<typeof updateProductRequestSchema>

/** Response of POST /admin/uploads. */
export const uploadImageResponseSchema = productImageSchema.pick({ url: true, publicId: true })

export type UploadImageResponse = z.infer<typeof uploadImageResponseSchema>
