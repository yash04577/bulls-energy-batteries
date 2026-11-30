import { Router } from 'express'
import { z } from 'zod'
import { createOrderRequestSchema, idSchema, orderListQuerySchema } from '@store/shared'
import { createOrder, getOrderById, listOrders } from '../controllers/order-controller'
import { requireAuth } from '../middleware/require-auth'
import { validate } from '../middleware/validate'
import { asyncHandler } from '../utils/async-handler'

/** Routes 14–16. */
export const ordersRouter: Router = Router()

ordersRouter.use('/orders', requireAuth)

ordersRouter.post(
  '/orders',
  validate({ body: createOrderRequestSchema }),
  asyncHandler(createOrder),
)

ordersRouter.get('/orders', validate({ query: orderListQuerySchema }), asyncHandler(listOrders))

ordersRouter.get(
  '/orders/:id',
  validate({ params: z.object({ id: idSchema }) }),
  asyncHandler(getOrderById),
)
