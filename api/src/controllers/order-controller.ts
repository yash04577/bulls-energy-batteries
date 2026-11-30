import type { Request, Response } from 'express'
import type { ApiPaginated, ApiSuccess, Order, OrderListQuery } from '@store/shared'
import { currentUser } from '../middleware/require-auth'
import { validParams, validQuery } from '../middleware/validate'
import { OrderModel, toApiOrder } from '../models/order'
import { notFound } from '../utils/app-error'
import { paginated, skipFor } from '../utils/query'

/**
 * Routes 15–16: a user reading their own orders. Creating one (route 14) is
 * part of the payment flow and lands in task 2.4.
 */

/** GET /orders */
export async function listOrders(req: Request, res: Response): Promise<void> {
  const query = validQuery<OrderListQuery>(req)
  const user = currentUser(req)

  const filter = {
    user: user._id,
    ...(query.status ? { status: query.status } : {}),
  }

  const [orders, total] = await Promise.all([
    OrderModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skipFor(query.page, query.pageSize))
      .limit(query.pageSize),
    OrderModel.countDocuments(filter),
  ])

  const body: ApiPaginated<Order> = paginated(
    orders.map(toApiOrder),
    query.page,
    query.pageSize,
    total,
  )
  res.status(200).json(body)
}

/**
 * GET /orders/:id
 *
 * The user filter is part of the query, not a check afterwards, so another
 * user's order is indistinguishable from one that does not exist — a 404, not
 * a 403, so order ids cannot be probed (CLAUDE.md section 7).
 */
export async function getOrderById(req: Request, res: Response): Promise<void> {
  const { id } = validParams<{ id: string }>(req)
  const user = currentUser(req)

  const order = await OrderModel.findOne({ _id: id, user: user._id })
  if (!order) throw notFound('That order does not exist.')

  const body: ApiSuccess<Order> = { data: toApiOrder(order) }
  res.status(200).json(body)
}
