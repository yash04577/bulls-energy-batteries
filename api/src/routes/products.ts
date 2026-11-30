import { Router } from 'express'
import { z } from 'zod'
import { productListQuerySchema } from '@store/shared'
import {
  getProductBySlug,
  listCategories,
  listProducts,
} from '../controllers/product-controller'
import { validate } from '../middleware/validate'
import { asyncHandler } from '../utils/async-handler'

/** Routes 11–13 in shared/API.md. Public: no auth, safe to cache and to SSR. */
export const productsRouter: Router = Router()

productsRouter.get(
  '/products',
  validate({ query: productListQuerySchema }),
  asyncHandler(listProducts),
)

/**
 * The slug is only length-checked, not matched against `slugSchema`. A product
 * URL is something a person can mistype or follow from a stale link, and
 * "there is no such product" is a 404 — answering 400 because the typo
 * contained an underscore would be a worse page for the same mistake.
 */
productsRouter.get(
  '/products/:slug',
  validate({ params: z.object({ slug: z.string().min(1).max(140) }) }),
  asyncHandler(getProductBySlug),
)

productsRouter.get('/categories', asyncHandler(listCategories))
