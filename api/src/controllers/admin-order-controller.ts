import type { Request, Response } from 'express'
import { Types } from 'mongoose'
import {
  canAdminTransition,
  type AdminOrder,
  type AdminOrderListQuery,
  type ApiPaginated,
  type ApiSuccess,
  type UpdateOrderStatusRequest,
} from '@store/shared'
import { validBody, validParams, validQuery } from '../middleware/validate'
import { OrderModel, toApiOrder, type OrderDoc } from '../models/order'
import { UserModel } from '../models/user'
import { AppError, notFound } from '../utils/app-error'
import { containsRegex, paginated, skipFor } from '../utils/query'

/** Routes 26–28: admin order management. */

interface OrderCustomer {
  id: string
  name: string
  email: string
}

/** `user` is null when the account has since been deleted; the order remains. */
function toAdminOrder(order: OrderDoc, customer: OrderCustomer | null): AdminOrder {
  return { ...toApiOrder(order), user: customer }
}

/** Looks up the customers for a page of orders in one query. */
async function customersFor(orders: OrderDoc[]): Promise<Map<string, OrderCustomer>> {
  const users = await UserModel.find({ _id: { $in: orders.map((order) => order.user) } })

  return new Map(
    users.map((user) => [
      user._id.toString(),
      { id: user._id.toString(), name: user.name, email: user.email },
    ]),
  )
}

/** GET /admin/orders — `q` matches an order id or a customer's email. */
export async function listOrders(req: Request, res: Response): Promise<void> {
  const query = validQuery<AdminOrderListQuery>(req)

  const filter: Record<string, unknown> = {}
  if (query.status) filter.status = query.status

  if (query.q) {
    const matches: Record<string, unknown>[] = []

    // An order id is only ever an exact match — a partial hex string is not
    // something anyone types on purpose.
    if (Types.ObjectId.isValid(query.q)) {
      matches.push({ _id: new Types.ObjectId(query.q) })
    }

    const customers = await UserModel.find({ email: containsRegex(query.q) }).select('_id')
    if (customers.length) {
      matches.push({ user: { $in: customers.map((user) => user._id) } })
    }

    // Nothing matched, so nothing can match the orders either.
    if (matches.length === 0) {
      res.status(200).json(paginated<AdminOrder>([], query.page, query.pageSize, 0))
      return
    }

    filter.$or = matches
  }

  const [orders, total] = await Promise.all([
    OrderModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skipFor(query.page, query.pageSize))
      .limit(query.pageSize),
    OrderModel.countDocuments(filter),
  ])

  const customers = await customersFor(orders)

  const body: ApiPaginated<AdminOrder> = paginated(
    orders.map((order) => toAdminOrder(order, customers.get(order.user.toString()) ?? null)),
    query.page,
    query.pageSize,
    total,
  )
  res.status(200).json(body)
}

/** GET /admin/orders/:id */
export async function getOrder(req: Request, res: Response): Promise<void> {
  const { id } = validParams<{ id: string }>(req)

  const order = await OrderModel.findById(id)
  if (!order) throw notFound('That order does not exist.')

  const customers = await customersFor([order])

  const body: ApiSuccess<AdminOrder> = {
    data: toAdminOrder(order, customers.get(order.user.toString()) ?? null),
  }
  res.status(200).json(body)
}

/**
 * PATCH /admin/orders/:id/status
 *
 * Only the moves in `ADMIN_ORDER_STATUS_TRANSITIONS` are allowed, which is the
 * same map the admin dropdown is built from — so the UI cannot offer a move
 * the API will refuse. `paid` and `failed` are reached only by the payment
 * flow, never by an admin.
 */
export async function updateOrderStatus(req: Request, res: Response): Promise<void> {
  const { id } = validParams<{ id: string }>(req)
  const body = validBody<UpdateOrderStatusRequest>(req)

  const order = await OrderModel.findById(id)
  if (!order) throw notFound('That order does not exist.')

  if (!canAdminTransition(order.status, body.status)) {
    throw new AppError(
      409,
      'INVALID_STATUS_TRANSITION',
      `An order cannot move from ${order.status} to ${body.status}.`,
    )
  }

  order.status = body.status
  await order.save()

  const customers = await customersFor([order])

  const response: ApiSuccess<AdminOrder> = {
    data: toAdminOrder(order, customers.get(order.user.toString()) ?? null),
  }
  res.status(200).json(response)
}
