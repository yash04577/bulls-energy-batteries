import crypto from 'node:crypto'
import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../app'
import type * as RazorpayService from '../services/razorpay'
import { env } from '../config/env'
import { OrderModel } from '../models/order'
import { UserModel } from '../models/user'
import {
  bearer,
  createTestOrder,
  createTestProduct,
  createTestUser,
  TEST_ADDRESS,
  TEST_ADDRESS_SAME_STATE,
} from '../test/helpers'

/**
 * Only the network call to Razorpay is mocked. The signature helpers are the
 * real ones — they are the security boundary of this whole flow, so a test
 * against a stubbed version of them would prove nothing.
 */
const gateway = vi.hoisted(() => ({
  created: [] as { amountInRupees: number; receipt: string }[],
  shouldFail: false,
  nextId: 'order_RZPTEST000001',
}))

vi.mock('../services/razorpay', async (importOriginal) => {
  const actual = await importOriginal<typeof RazorpayService>()

  return {
    ...actual,
    createRazorpayOrder: vi.fn(async (options: { amountInRupees: number; receipt: string }) => {
      gateway.created.push(options)
      if (gateway.shouldFail) {
        const { AppError } = await import('../utils/app-error')
        throw new AppError(502, 'PAYMENT_GATEWAY_ERROR', 'Gateway down')
      }
      return { id: gateway.nextId, amount: options.amountInRupees, currency: 'INR' }
    }),
  }
})

const app = createApp()

beforeEach(() => {
  gateway.created.length = 0
  gateway.shouldFail = false
  gateway.nextId = 'order_RZPTEST000001'
})

/** The signature Razorpay Checkout hands the browser. */
function paymentSignature(razorpayOrderId: string, razorpayPaymentId: string): string {
  return crypto
    .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex')
}

/** A signed webhook delivery, exactly as Razorpay sends one. */
function webhookRequest(options: {
  event: string
  razorpayOrderId: string
  razorpayPaymentId?: string
  eventId?: string
  secret?: string
}) {
  const payload =
    options.event === 'order.paid'
      ? {
          event: options.event,
          payload: {
            order: { entity: { id: options.razorpayOrderId } },
            payment: { entity: { id: options.razorpayPaymentId ?? 'pay_RZPTEST1' } },
          },
        }
      : {
          event: options.event,
          payload: {
            payment: {
              entity: {
                id: options.razorpayPaymentId ?? 'pay_RZPTEST1',
                order_id: options.razorpayOrderId,
              },
            },
          },
        }

  const raw = JSON.stringify(payload)
  const signature = crypto
    .createHmac('sha256', options.secret ?? env.RAZORPAY_WEBHOOK_SECRET)
    .update(raw)
    .digest('hex')

  return request(app)
    .post('/webhooks/razorpay')
    .set('Content-Type', 'application/json')
    .set('x-razorpay-signature', signature)
    .set('x-razorpay-event-id', options.eventId ?? 'evt_default')
    .send(raw)
}

describe('POST /orders', () => {
  it('computes the amount from database prices and stores snapshots', async () => {
    const { token, user } = await createTestUser()
    const product = await createTestProduct({ name: 'Cell', price: 499 })

    const response = await request(app)
      .post('/orders')
      .set('Authorization', bearer(token))
      .send({
        items: [{ productId: product._id.toString(), quantity: 3 }],
        address: TEST_ADDRESS,
      })

    // Prices exclude GST, so the charged total is the net ₹1,497 plus 18%
    // (₹269.46), rounded to a whole rupee: ₹1,766.
    expect(response.status).toBe(201)
    expect(response.body.data).toMatchObject({
      amount: 1766,
      currency: 'INR',
      razorpayOrderId: 'order_RZPTEST000001',
      keyId: env.RAZORPAY_KEY_ID,
    })

    const stored = await OrderModel.findById(response.body.data.orderId)
    expect(stored).toMatchObject({ amount: 1766, status: 'pending' })
    expect(stored?.user.toString()).toBe(user._id.toString())
    expect(stored?.items[0]).toMatchObject({ name: 'Cell', price: 499, quantity: 3 })

    // Karnataka is not the seller's state, so this is an inter-state supply.
    expect(stored?.tax).toMatchObject({
      subtotal: 1497,
      taxKind: 'inter_state',
      placeOfSupply: '29',
      taxPaise: 26_946,
      igstPaise: 26_946,
      cgstPaise: 0,
      sgstPaise: 0,
      // 1497.00 + 269.46 = 1766.46, so 46 paise come *off* to reach ₹1,766.
      roundOffPaise: -46,
    })

    // The round-off is not a fudge: the parts add up to the charged total.
    expect(
      stored!.tax!.subtotal * 100 + stored!.tax!.taxPaise + stored!.tax!.roundOffPaise,
    ).toBe(stored!.amount * 100)

    // Razorpay is asked for the gross total — the figure the customer pays.
    expect(gateway.created[0]).toEqual({
      amountInRupees: 1766,
      receipt: response.body.data.orderId,
    })
  })

  it('splits tax as CGST and SGST when the supply is within the state', async () => {
    const { token } = await createTestUser()
    const product = await createTestProduct({ price: 1000 })

    const response = await request(app)
      .post('/orders')
      .set('Authorization', bearer(token))
      .send({
        items: [{ productId: product._id.toString(), quantity: 1 }],
        address: TEST_ADDRESS_SAME_STATE,
      })

    expect(response.status).toBe(201)
    expect(response.body.data.amount).toBe(1180)

    const stored = await OrderModel.findById(response.body.data.orderId)
    expect(stored?.tax).toMatchObject({
      taxKind: 'intra_state',
      placeOfSupply: '05',
      taxPaise: 18_000,
      cgstPaise: 9_000,
      sgstPaise: 9_000,
      igstPaise: 0,
      roundOffPaise: 0,
    })
  })

  it('taxes each line at its own rate', async () => {
    const { token } = await createTestUser()
    const standard = await createTestProduct({ price: 1000, gstRate: 18 })
    const reduced = await createTestProduct({ price: 1000, gstRate: 5 })

    const response = await request(app)
      .post('/orders')
      .set('Authorization', bearer(token))
      .send({
        items: [
          { productId: standard._id.toString(), quantity: 1 },
          { productId: reduced._id.toString(), quantity: 1 },
        ],
        address: TEST_ADDRESS,
      })

    expect(response.status).toBe(201)
    // 180 + 50 on a net 2000.
    expect(response.body.data.amount).toBe(2230)

    const stored = await OrderModel.findById(response.body.data.orderId)
    expect(stored?.items.map((item) => item.taxPaise)).toEqual([18_000, 5_000])
    expect(stored?.tax?.taxPaise).toBe(23_000)
  })

  it('refuses an address whose state is not an Indian state', async () => {
    const { token } = await createTestUser()
    const product = await createTestProduct()

    const response = await request(app)
      .post('/orders')
      .set('Authorization', bearer(token))
      .send({
        items: [{ productId: product._id.toString(), quantity: 1 }],
        address: { ...TEST_ADDRESS, state: 'Lower Wolfram' },
      })

    // Place of supply decides the tax split, so an unidentifiable state is a
    // validation failure rather than something to guess at.
    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_ERROR')
  })

  it('ignores a price and total sent by the client', async () => {
    const { token } = await createTestUser()
    const product = await createTestProduct({ price: 499 })

    const response = await request(app)
      .post('/orders')
      .set('Authorization', bearer(token))
      .send({
        items: [{ productId: product._id.toString(), quantity: 1, price: 1, amount: 1 }],
        address: TEST_ADDRESS,
        amount: 1,
        total: 1,
        price: 1,
      })

    expect(response.status).toBe(201)
    // The server's own figure: ₹499 net, plus 18% GST, rounded.
    expect(response.body.data.amount).toBe(589)

    const stored = await OrderModel.findById(response.body.data.orderId)
    expect(stored?.amount).toBe(589)
    expect(stored?.items[0].price).toBe(499)
  })

  it('sums several lines', async () => {
    const { token } = await createTestUser()
    const first = await createTestProduct({ price: 499 })
    const second = await createTestProduct({ price: 100 })

    const response = await request(app)
      .post('/orders')
      .set('Authorization', bearer(token))
      .send({
        items: [
          { productId: first._id.toString(), quantity: 2 },
          { productId: second._id.toString(), quantity: 3 },
        ],
        address: TEST_ADDRESS,
      })

    // Net ₹1,298, plus 18% (₹233.64), rounded to ₹1,532.
    expect(response.body.data.amount).toBe(1532)
  })

  it('refuses an out-of-stock product', async () => {
    const { token } = await createTestUser()
    const product = await createTestProduct({ name: 'Sold Out', inStock: false })

    const response = await request(app)
      .post('/orders')
      .set('Authorization', bearer(token))
      .send({ items: [{ productId: product._id.toString(), quantity: 1 }], address: TEST_ADDRESS })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('OUT_OF_STOCK')
    expect(await OrderModel.countDocuments()).toBe(0)
  })

  it('refuses an inactive product', async () => {
    const { token } = await createTestUser()
    const product = await createTestProduct({ name: 'Withdrawn', isActive: false })

    const response = await request(app)
      .post('/orders')
      .set('Authorization', bearer(token))
      .send({ items: [{ productId: product._id.toString(), quantity: 1 }], address: TEST_ADDRESS })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('PRODUCT_INACTIVE')
    expect(await OrderModel.countDocuments()).toBe(0)
  })

  it('refuses a product that no longer exists', async () => {
    const { token } = await createTestUser()

    const response = await request(app)
      .post('/orders')
      .set('Authorization', bearer(token))
      .send({
        items: [{ productId: '65a1c0de0000000000009999', quantity: 1 }],
        address: TEST_ADDRESS,
      })

    expect(response.status).toBe(404)
  })

  it('refuses an empty cart', async () => {
    const { token } = await createTestUser()

    const response = await request(app)
      .post('/orders')
      .set('Authorization', bearer(token))
      .send({ items: [], address: TEST_ADDRESS })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_ERROR')
  })

  it('needs a token', async () => {
    const product = await createTestProduct()

    const response = await request(app)
      .post('/orders')
      .send({ items: [{ productId: product._id.toString(), quantity: 1 }], address: TEST_ADDRESS })

    expect(response.status).toBe(401)
  })

  it('saves the address to the profile when asked', async () => {
    const { token, user } = await createTestUser()
    const product = await createTestProduct()

    await request(app)
      .post('/orders')
      .set('Authorization', bearer(token))
      .send({
        items: [{ productId: product._id.toString(), quantity: 1 }],
        address: TEST_ADDRESS,
        saveAddress: true,
      })

    const after = await UserModel.findById(user._id)
    expect(after?.addresses).toHaveLength(1)
    expect(after?.addresses[0]).toMatchObject({ city: 'Bengaluru', isDefault: true })
  })

  it('marks the order failed and reports a gateway error when Razorpay is unreachable', async () => {
    gateway.shouldFail = true
    const { token } = await createTestUser()
    const product = await createTestProduct()

    const response = await request(app)
      .post('/orders')
      .set('Authorization', bearer(token))
      .send({ items: [{ productId: product._id.toString(), quantity: 1 }], address: TEST_ADDRESS })

    expect(response.status).toBe(502)
    expect(response.body.error.code).toBe('PAYMENT_GATEWAY_ERROR')

    // The order is left in a state that cannot be mistaken for payable.
    const stored = await OrderModel.findOne()
    expect(stored?.status).toBe('failed')
    expect(stored?.razorpayOrderId).toBeUndefined()
  })
})

describe('POST /payments/verify', () => {
  async function pendingOrder() {
    const customer = await createTestUser()
    const order = await createTestOrder({
      user: customer.user._id,
      razorpayOrderId: 'order_RZPTEST000001',
    })
    return { customer, order }
  }

  it('marks the order paid when the signature is valid', async () => {
    const { customer, order } = await pendingOrder()

    const response = await request(app)
      .post('/payments/verify')
      .set('Authorization', bearer(customer.token))
      .send({
        razorpay_order_id: 'order_RZPTEST000001',
        razorpay_payment_id: 'pay_RZPTEST1',
        razorpay_signature: paymentSignature('order_RZPTEST000001', 'pay_RZPTEST1'),
      })

    expect(response.status).toBe(200)
    expect(response.body.data).toEqual({ orderId: order._id.toString(), status: 'paid' })

    const stored = await OrderModel.findById(order._id)
    expect(stored).toMatchObject({ status: 'paid', razorpayPaymentId: 'pay_RZPTEST1' })
    expect(stored?.paidAt).toBeInstanceOf(Date)
  })

  it('rejects an invalid signature and leaves the order pending', async () => {
    const { customer, order } = await pendingOrder()

    const response = await request(app)
      .post('/payments/verify')
      .set('Authorization', bearer(customer.token))
      .send({
        razorpay_order_id: 'order_RZPTEST000001',
        razorpay_payment_id: 'pay_RZPTEST1',
        razorpay_signature: 'a'.repeat(64),
      })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('INVALID_SIGNATURE')

    const stored = await OrderModel.findById(order._id)
    expect(stored?.status).toBe('pending')
  })

  it('rejects a signature made with the wrong secret', async () => {
    const { customer, order } = await pendingOrder()

    const forged = crypto
      .createHmac('sha256', 'not-the-key-secret')
      .update('order_RZPTEST000001|pay_RZPTEST1')
      .digest('hex')

    const response = await request(app)
      .post('/payments/verify')
      .set('Authorization', bearer(customer.token))
      .send({
        razorpay_order_id: 'order_RZPTEST000001',
        razorpay_payment_id: 'pay_RZPTEST1',
        razorpay_signature: forged,
      })

    expect(response.status).toBe(400)
    expect((await OrderModel.findById(order._id))?.status).toBe('pending')
  })

  it('is idempotent: calling it twice does not change the order again', async () => {
    const { customer, order } = await pendingOrder()

    const body = {
      razorpay_order_id: 'order_RZPTEST000001',
      razorpay_payment_id: 'pay_RZPTEST1',
      razorpay_signature: paymentSignature('order_RZPTEST000001', 'pay_RZPTEST1'),
    }

    const first = await request(app)
      .post('/payments/verify')
      .set('Authorization', bearer(customer.token))
      .send(body)
    const paidAt = (await OrderModel.findById(order._id))?.paidAt

    const second = await request(app)
      .post('/payments/verify')
      .set('Authorization', bearer(customer.token))
      .send(body)

    expect(first.status).toBe(200)
    expect(second.status).toBe(200)
    expect(second.body.data.status).toBe('paid')

    const stored = await OrderModel.findById(order._id)
    expect(stored?.paidAt?.getTime()).toBe(paidAt?.getTime())
  })

  it('will not let one customer confirm another customer’s order', async () => {
    const { order } = await pendingOrder()
    const attacker = await createTestUser()

    const response = await request(app)
      .post('/payments/verify')
      .set('Authorization', bearer(attacker.token))
      .send({
        razorpay_order_id: 'order_RZPTEST000001',
        razorpay_payment_id: 'pay_RZPTEST1',
        razorpay_signature: paymentSignature('order_RZPTEST000001', 'pay_RZPTEST1'),
      })

    expect(response.status).toBe(404)
    expect((await OrderModel.findById(order._id))?.status).toBe('pending')
  })

  it('needs a token', async () => {
    await pendingOrder()

    const response = await request(app).post('/payments/verify').send({
      razorpay_order_id: 'order_RZPTEST000001',
      razorpay_payment_id: 'pay_RZPTEST1',
      razorpay_signature: paymentSignature('order_RZPTEST000001', 'pay_RZPTEST1'),
    })

    expect(response.status).toBe(401)
  })
})

describe('POST /webhooks/razorpay', () => {
  async function pendingOrder(razorpayOrderId = 'order_RZPTEST000001') {
    const customer = await createTestUser()
    const order = await createTestOrder({ user: customer.user._id, razorpayOrderId })
    return { customer, order }
  }

  it('rejects an invalid signature', async () => {
    const { order } = await pendingOrder()

    const response = await request(app)
      .post('/webhooks/razorpay')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', 'a'.repeat(64))
      .send(JSON.stringify({ event: 'payment.captured' }))

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('INVALID_SIGNATURE')
    expect((await OrderModel.findById(order._id))?.status).toBe('pending')
  })

  it('rejects a signature made with the key secret instead of the webhook secret', async () => {
    const { order } = await pendingOrder()

    const response = await webhookRequest({
      event: 'payment.captured',
      razorpayOrderId: 'order_RZPTEST000001',
      secret: env.RAZORPAY_KEY_SECRET,
    })

    expect(response.status).toBe(400)
    expect((await OrderModel.findById(order._id))?.status).toBe('pending')
  })

  it('rejects a body altered after signing', async () => {
    await pendingOrder()

    const signed = JSON.stringify({ event: 'payment.captured', payload: {} })
    const signature = crypto
      .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
      .update(signed)
      .digest('hex')

    const response = await request(app)
      .post('/webhooks/razorpay')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', signature)
      .send(JSON.stringify({ event: 'payment.captured', payload: { tampered: true } }))

    expect(response.status).toBe(400)
  })

  it('marks an order paid on payment.captured', async () => {
    const { order } = await pendingOrder()

    const response = await webhookRequest({
      event: 'payment.captured',
      razorpayOrderId: 'order_RZPTEST000001',
      razorpayPaymentId: 'pay_FROMHOOK',
      eventId: 'evt_1',
    })

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ received: true })

    const stored = await OrderModel.findById(order._id)
    expect(stored).toMatchObject({ status: 'paid', razorpayPaymentId: 'pay_FROMHOOK' })
    expect(stored?.webhookEventIds).toEqual(['evt_1'])
  })

  it('marks an order paid on order.paid', async () => {
    const { order } = await pendingOrder()

    await webhookRequest({
      event: 'order.paid',
      razorpayOrderId: 'order_RZPTEST000001',
      eventId: 'evt_2',
    })

    expect((await OrderModel.findById(order._id))?.status).toBe('paid')
  })

  it('completes an order that /payments/verify never confirmed', async () => {
    const { order } = await pendingOrder()

    // The customer closed the tab: no call to /payments/verify at all.
    await webhookRequest({
      event: 'payment.captured',
      razorpayOrderId: 'order_RZPTEST000001',
      eventId: 'evt_3',
    })

    const stored = await OrderModel.findById(order._id)
    expect(stored?.status).toBe('paid')
    expect(stored?.paidAt).toBeInstanceOf(Date)
  })

  it('is idempotent when the same event is delivered twice', async () => {
    const { order } = await pendingOrder()

    await webhookRequest({
      event: 'payment.captured',
      razorpayOrderId: 'order_RZPTEST000001',
      eventId: 'evt_same',
    })
    const paidAt = (await OrderModel.findById(order._id))?.paidAt

    const second = await webhookRequest({
      event: 'payment.captured',
      razorpayOrderId: 'order_RZPTEST000001',
      eventId: 'evt_same',
    })

    expect(second.status).toBe(200)

    const stored = await OrderModel.findById(order._id)
    expect(stored?.paidAt?.getTime()).toBe(paidAt?.getTime())
    expect(stored?.webhookEventIds).toEqual(['evt_same'])
  })

  it('does not re-pay an order /payments/verify already confirmed', async () => {
    const { customer, order } = await pendingOrder()

    await request(app)
      .post('/payments/verify')
      .set('Authorization', bearer(customer.token))
      .send({
        razorpay_order_id: 'order_RZPTEST000001',
        razorpay_payment_id: 'pay_RZPTEST1',
        razorpay_signature: paymentSignature('order_RZPTEST000001', 'pay_RZPTEST1'),
      })

    const paidAt = (await OrderModel.findById(order._id))?.paidAt

    const response = await webhookRequest({
      event: 'payment.captured',
      razorpayOrderId: 'order_RZPTEST000001',
      razorpayPaymentId: 'pay_RZPTEST1',
      eventId: 'evt_after_verify',
    })

    expect(response.status).toBe(200)

    const stored = await OrderModel.findById(order._id)
    expect(stored?.status).toBe('paid')
    expect(stored?.paidAt?.getTime()).toBe(paidAt?.getTime())
    // The event is still recorded, so a redelivery is recognised as a replay.
    expect(stored?.webhookEventIds).toContain('evt_after_verify')
  })

  it('does not erase a recorded payment id when a later event omits one', async () => {
    const { customer, order } = await pendingOrder()

    await request(app)
      .post('/payments/verify')
      .set('Authorization', bearer(customer.token))
      .send({
        razorpay_order_id: 'order_RZPTEST000001',
        razorpay_payment_id: 'pay_THEREALONE',
        razorpay_signature: paymentSignature('order_RZPTEST000001', 'pay_THEREALONE'),
      })

    // An order.paid delivery that names no payment entity at all.
    const raw = JSON.stringify({
      event: 'order.paid',
      payload: { order: { entity: { id: 'order_RZPTEST000001' } } },
    })
    const signature = crypto
      .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
      .update(raw)
      .digest('hex')

    const response = await request(app)
      .post('/webhooks/razorpay')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', signature)
      .set('x-razorpay-event-id', 'evt_no_payment_id')
      .send(raw)

    expect(response.status).toBe(200)
    expect((await OrderModel.findById(order._id))?.razorpayPaymentId).toBe('pay_THEREALONE')
  })

  it('marks an order failed on payment.failed', async () => {
    const { order } = await pendingOrder()

    await webhookRequest({
      event: 'payment.failed',
      razorpayOrderId: 'order_RZPTEST000001',
      eventId: 'evt_failed',
    })

    expect((await OrderModel.findById(order._id))?.status).toBe('failed')
  })

  it('lets a customer who retries after a failure still pay', async () => {
    const { order } = await pendingOrder()

    await webhookRequest({
      event: 'payment.failed',
      razorpayOrderId: 'order_RZPTEST000001',
      eventId: 'evt_attempt_1',
    })
    expect((await OrderModel.findById(order._id))?.status).toBe('failed')

    await webhookRequest({
      event: 'payment.captured',
      razorpayOrderId: 'order_RZPTEST000001',
      razorpayPaymentId: 'pay_retry',
      eventId: 'evt_attempt_2',
    })

    const stored = await OrderModel.findById(order._id)
    expect(stored).toMatchObject({ status: 'paid', razorpayPaymentId: 'pay_retry' })
  })

  it('does not resurrect a cancelled order', async () => {
    const customer = await createTestUser()
    const order = await createTestOrder({
      user: customer.user._id,
      razorpayOrderId: 'order_RZPTEST000001',
      status: 'cancelled',
    })

    const response = await webhookRequest({
      event: 'payment.captured',
      razorpayOrderId: 'order_RZPTEST000001',
      eventId: 'evt_late',
    })

    expect(response.status).toBe(200)
    expect((await OrderModel.findById(order._id))?.status).toBe('cancelled')
  })

  /** Sends an arbitrary body, correctly signed with the webhook secret. */
  function signedRaw(raw: string, eventId = 'evt_raw') {
    const signature = crypto
      .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
      .update(raw)
      .digest('hex')

    return request(app)
      .post('/webhooks/razorpay')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', signature)
      .set('x-razorpay-event-id', eventId)
      .send(raw)
  }

  it('answers 200 to a correctly signed body that is not JSON', async () => {
    // Retrying cannot turn this into valid JSON, so asking for a retry would
    // just mean receiving it forever.
    const response = await signedRaw('this is not json at all')

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ received: true })
  })

  it('answers 200 to a signed body that is not a Razorpay event', async () => {
    const response = await signedRaw(JSON.stringify({ hello: 'world' }))

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ received: true })
  })

  it('answers 200 to a handled event that carries no order id', async () => {
    const response = await signedRaw(
      JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: {} } } }),
    )

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ received: true })
  })

  it('is idempotent for a redelivered payment.failed', async () => {
    const { order } = await pendingOrder()

    await webhookRequest({
      event: 'payment.failed',
      razorpayOrderId: 'order_RZPTEST000001',
      eventId: 'evt_failed_twice',
    })
    await webhookRequest({
      event: 'payment.failed',
      razorpayOrderId: 'order_RZPTEST000001',
      eventId: 'evt_failed_twice',
    })

    const stored = await OrderModel.findById(order._id)
    expect(stored?.status).toBe('failed')
    expect(stored?.webhookEventIds).toEqual(['evt_failed_twice'])
  })

  it('records a payment.failed arriving after the order is already paid, without changing it', async () => {
    const { order } = await pendingOrder()

    await webhookRequest({
      event: 'payment.captured',
      razorpayOrderId: 'order_RZPTEST000001',
      eventId: 'evt_ok',
    })
    await webhookRequest({
      event: 'payment.failed',
      razorpayOrderId: 'order_RZPTEST000001',
      eventId: 'evt_late_failure',
    })

    const stored = await OrderModel.findById(order._id)
    expect(stored?.status).toBe('paid')
    expect(stored?.webhookEventIds).toEqual(['evt_ok', 'evt_late_failure'])
  })

  it('answers 200 for an event it does not handle', async () => {
    const response = await webhookRequest({
      event: 'payment.authorized',
      razorpayOrderId: 'order_RZPTEST000001',
    })

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ received: true })
  })

  it('answers 200 for an order it does not know, so Razorpay stops retrying', async () => {
    const response = await webhookRequest({
      event: 'payment.captured',
      razorpayOrderId: 'order_FROM_ANOTHER_ENVIRONMENT',
    })

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ received: true })
  })

  it('needs no authentication: the signature is the authentication', async () => {
    const { order } = await pendingOrder()

    const response = await webhookRequest({
      event: 'payment.captured',
      razorpayOrderId: 'order_RZPTEST000001',
      eventId: 'evt_noauth',
    })

    expect(response.status).toBe(200)
    expect((await OrderModel.findById(order._id))?.status).toBe('paid')
  })
})
