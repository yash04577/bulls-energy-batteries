import { Router } from 'express'
import { z } from 'zod'
import { idSchema, orderListQuerySchema } from '@store/shared'
import { getOrderById, listOrders } from '../controllers/order-controller'
import { requireAuth } from '../middleware/require-auth'
import { validate } from '../middleware/validate'
import { asyncHandler } from '../utils/async-handler'

/** Routes 15–16. Route 14 (creating an order) arrives with the payment flow. */
export const ordersRouter: Router = Router()

ordersRouter.use('/orders', requireAuth)

ordersRouter.get('/orders', validate({ query: orderListQuerySchema }), asyncHandler(listOrders))

ordersRouter.get(
  '/orders/:id',
  validate({ params: z.object({ id: idSchema }) }),
  asyncHandler(getOrderById),
)
