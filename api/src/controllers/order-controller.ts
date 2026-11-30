import type { Request, Response } from 'express'
import { CURRENCY, type ApiPaginated, type ApiSuccess, type CreateOrderRequest, type CreateOrderResponse, type Order, type OrderListQuery } from '@store/shared'
import { env } from '../config/env'
import { logger } from '../config/logger'
import { currentUser } from '../middleware/require-auth'
import { validBody, validParams, validQuery } from '../middleware/validate'
import { OrderModel, toApiOrder, type OrderItemDoc } from '../models/order'
import { ProductModel } from '../models/product'
import { createRazorpayOrder } from '../services/razorpay'
import { AppError, notFound } from '../utils/app-error'
import { paginated, skipFor } from '../utils/query'

/** Routes 14–16: placing an order, and reading your own. */

/**
 * POST /orders
 *
 * The request carries only `{ productId, quantity }[]` and an address. Every
 * price, and therefore the total, is read from the database — the client has
 * no way to influence what it is charged (CLAUDE.md section 5). The request
 * schema does not even have a price field, so a tampered one is dropped before
 * this code runs; the total below is computed from scratch regardless.
 */
export async function createOrder(req: Request, res: Response): Promise<void> {
  const body = validBody<CreateOrderRequest>(req)
  const user = currentUser(req)

  const products = await ProductModel.find({
    _id: { $in: body.items.map((line) => line.productId) },
  })
  const byId = new Map(products.map((product) => [product._id.toString(), product]))

  const items: OrderItemDoc[] = body.items.map((line) => {
    const product = byId.get(line.productId)

    if (!product) {
      throw notFound('A product in your cart no longer exists.')
    }
    if (!product.isActive) {
      throw new AppError(400, 'PRODUCT_INACTIVE', `${product.name} is no longer available.`)
    }
    if (!product.inStock) {
      throw new AppError(400, 'OUT_OF_STOCK', `${product.name} is out of stock.`)
    }

    // A snapshot: later edits to the product must not rewrite this order.
    return {
      productId: product._id,
      name: product.name,
      slug: product.slug,
      price: product.price,
      ...(product.images[0] ? { image: product.images[0].url } : {}),
      quantity: line.quantity,
    }
  })

  // The total, from database prices. No shipping and no discounts in the MVP,
  // so an order's amount is exactly the sum of its lines.
  const amount = items.reduce((sum, item) => sum + item.price * item.quantity, 0)

  const order = await OrderModel.create({
    user: user._id,
    items,
    amount,
    currency: CURRENCY,
    address: body.address,
    status: 'pending',
  })

  let razorpayOrder
  try {
    razorpayOrder = await createRazorpayOrder({
      amountInPaise: amount,
      // Our own order id, so a payment in the Razorpay dashboard can be traced
      // back to an order here.
      receipt: order._id.toString(),
    })
  } catch (err) {
    // The order exists but can never be paid, because no Razorpay order was
    // created for it. Marking it failed keeps it out of the customer's
    // "awaiting payment" list; they retry by placing a new one.
    order.status = 'failed'
    await order.save()

    logger.error({ err, orderId: order._id.toString() }, 'Razorpay order creation failed')
    throw err
  }

  order.razorpayOrderId = razorpayOrder.id
  await order.save()

  if (body.saveAddress) {
    await saveAddressToProfile(user, body.address)
  }

  const response: ApiSuccess<CreateOrderResponse> = {
    data: {
      orderId: order._id.toString(),
      razorpayOrderId: razorpayOrder.id,
      amount,
      currency: CURRENCY,
      // The public key id. The secret never leaves the server.
      keyId: env.RAZORPAY_KEY_ID,
    },
  }
  res.status(201).json(response)
}

/**
 * Saves the checkout address to the profile when asked. Failing here must not
 * fail the order — the payment is the point, and the address is a convenience.
 */
async function saveAddressToProfile(
  user: ReturnType<typeof currentUser>,
  address: CreateOrderRequest['address'],
): Promise<void> {
  try {
    const isFirst = user.addresses.length === 0
    user.addresses.push({ ...address, isDefault: isFirst } as never)
    await user.save()
  } catch (err) {
    logger.error({ err, userId: user._id.toString() }, 'Could not save the checkout address')
  }
}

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
