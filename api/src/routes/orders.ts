import { Router } from 'express'
import { z } from 'zod'
import { createOrderRequestSchema, idSchema, orderListQuerySchema } from '@store/shared'
import {
  createOrder,
  getOrderById,
  getOrderPayment,
  listOrders,
} from '../controllers/order-controller'
import { downloadInvoice } from '../controllers/invoice-controller'
import { requireAuth } from '../middleware/require-auth'
import { validate } from '../middleware/validate'
import { asyncHandler } from '../utils/async-handler'

/** Routes 14–16b. */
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

// Reopens Checkout for an order that was created but never paid.
ordersRouter.get(
  '/orders/:id/payment',
  validate({ params: z.object({ id: idSchema }) }),
  asyncHandler(getOrderPayment),
)

// The GST tax invoice, as a PDF. Available once the order has been paid for.
ordersRouter.get(
  '/orders/:id/invoice',
  validate({ params: z.object({ id: idSchema }) }),
  asyncHandler(downloadInvoice),
)
