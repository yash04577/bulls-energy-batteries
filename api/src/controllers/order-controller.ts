import type { Request, Response } from 'express'
import {
  CURRENCY,
  computeOrderTax,
  type ApiPaginated,
  type ApiSuccess,
  type CreateOrderRequest,
  type CreateOrderResponse,
  type Order,
  type OrderListQuery,
} from '@store/shared'
import { env } from '../config/env'
import { logger } from '../config/logger'
import { currentUser } from '../middleware/require-auth'
import { validBody, validParams, validQuery } from '../middleware/validate'
import { OrderModel, toApiOrder, type OrderItemDoc } from '../models/order'
import { ProductModel } from '../models/product'
import { createRazorpayOrder } from '../services/razorpay'
import { isPayable } from '../services/payment-service'
import { AppError, notFound } from '../utils/app-error'
import { paginated, skipFor } from '../utils/query'

/** Routes 14–16a: placing an order, reading your own, and paying for it again. */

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

  /** The snapshot, before tax: everything that describes *what* was bought. */
  const lines = body.items.map((line) => {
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

    // A snapshot: later edits to the product must not rewrite this order. That
    // now includes its tax classification — reclassifying a product next year
    // must not restate an invoice already issued (CLAUDE.md section 6.6).
    return {
      productId: product._id,
      name: product.name,
      slug: product.slug,
      price: product.price,
      ...(product.images[0] ? { image: product.images[0].url } : {}),
      quantity: line.quantity,
      hsnCode: product.hsnCode,
      gstRate: product.gstRate,
    }
  })

  /**
   * Tax, from database prices and the delivery address, in one place.
   *
   * Prices are **exclusive** of GST, so unlike before, the amount charged is
   * not the sum of the lines: it is that sum plus tax plus a round-off to a
   * whole rupee. The client never sends and never influences any of it — the
   * request schema has no price, no rate and no total.
   *
   * `computeOrderTax` is the same function the checkout page calls to show the
   * customer what they will pay, so the quote and the charge cannot disagree.
   */
  const tax = computeOrderTax({
    lines,
    placeOfSupplyState: body.address.state,
  })

  const items: OrderItemDoc[] = lines.map((line, index) => ({
    ...line,
    // Positional: `computeOrderTax` returns line tax in the order it was given.
    taxPaise: tax.lines[index]!.taxPaise,
  }))

  const amount = tax.amount

  const order = await OrderModel.create({
    user: user._id,
    items,
    amount,
    tax: {
      subtotal: tax.subtotal,
      taxKind: tax.taxKind,
      placeOfSupply: tax.placeOfSupply,
      taxPaise: tax.taxPaise,
      cgstPaise: tax.cgstPaise,
      sgstPaise: tax.sgstPaise,
      igstPaise: tax.igstPaise,
      roundOffPaise: tax.roundOffPaise,
    },
    currency: CURRENCY,
    address: body.address,
    status: 'pending',
  })

  let razorpayOrder
  try {
    razorpayOrder = await createRazorpayOrder({
      amountInRupees: amount,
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


/**
 * GET /orders/:id/payment
 *
 * Everything needed to reopen Razorpay Checkout for an order that was created
 * but never paid — the customer closed the modal, or their card was declined.
 *
 * Without this there is no way back to a `pending` order: `POST /orders` would
 * create a second one and strand the first forever. It returns the same shape
 * as **14** so the frontend can feed either into Checkout unchanged.
 *
 * The Razorpay order is reused rather than recreated, so a retry lands on the
 * same `razorpayOrderId` the webhook already knows about, and the amount is
 * the one computed from database prices when the order was placed.
 */
export async function getOrderPayment(req: Request, res: Response): Promise<void> {
  const { id } = validParams<{ id: string }>(req)
  const user = currentUser(req)

  // Scoped to the signed-in user, like **16**, so someone else's order is a
  // 404 and ids cannot be probed.
  const order = await OrderModel.findOne({ _id: id, user: user._id })
  if (!order) throw notFound('That order does not exist.')

  if (!isPayable(order.status)) {
    throw new AppError(
      409,
      'ORDER_NOT_PAYABLE',
      `This order is already ${order.status} and cannot be paid for again.`,
    )
  }

  if (!order.razorpayOrderId) {
    // Order creation got as far as saving but the Razorpay call failed, so
    // there is nothing for Checkout to open. Placing a new order is the only
    // way forward.
    throw new AppError(
      409,
      'ORDER_NOT_PAYABLE',
      'This order has no payment attached. Please place it again.',
    )
  }

  const response: ApiSuccess<CreateOrderResponse> = {
    data: {
      orderId: order._id.toString(),
      razorpayOrderId: order.razorpayOrderId,
      amount: order.amount,
      currency: CURRENCY,
      keyId: env.RAZORPAY_KEY_ID,
    },
  }
  res.status(200).json(response)
}
