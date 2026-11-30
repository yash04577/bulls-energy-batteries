import { Router } from 'express'
import { z } from 'zod'
import { productListQuerySchema, slugSchema } from '@store/shared'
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

productsRouter.get(
  '/products/:slug',
  validate({ params: z.object({ slug: slugSchema }) }),
  asyncHandler(getProductBySlug),
)

productsRouter.get('/categories', asyncHandler(listCategories))
