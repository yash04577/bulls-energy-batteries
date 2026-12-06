import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { Types } from 'mongoose'
import { createApp } from '../app'
import { CounterModel } from '../models/counter'
import { OrderModel } from '../models/order'
import { markOrderPaid } from '../services/payment-service'
import {
  bearer,
  createTestAdmin,
  createTestOrder,
  createTestUser,
  missingId,
  TEST_ADDRESS_SAME_STATE,
} from '../test/helpers'

const app = createApp()

/**
 * Invoice numbering and the PDF download — routes 16b and 25a.
 *
 * The numbering tests matter more than they look: a duplicate invoice number
 * is a compliance problem, not a cosmetic one, so the idempotency of
 * `markOrderPaid` is asserted directly rather than assumed.
 */

describe('invoice numbering', () => {
  it('issues a number when an order is first marked paid', async () => {
    const { user } = await createTestUser()
    const order = await createTestOrder({ user: user._id, status: 'pending' })

    const result = await markOrderPaid({ orderId: order._id, razorpayPaymentId: 'pay_1' })

    expect(result?.changed).toBe(true)
    expect(result?.order.invoiceNumber).toMatch(/^BE\/\d{2}-\d{2}\/0001$/)
    expect(result?.order.invoiceDate).toBeInstanceOf(Date)
  })

  it('numbers orders sequentially within the financial year', async () => {
    const { user } = await createTestUser()

    const numbers: string[] = []
    for (let i = 0; i < 3; i += 1) {
      const order = await createTestOrder({ user: user._id, status: 'pending' })
      const result = await markOrderPaid({ orderId: order._id })
      numbers.push(result!.order.invoiceNumber!)
    }

    const sequences = numbers.map((number) => number.split('/')[2])
    expect(sequences).toEqual(['0001', '0002', '0003'])
  })

  it('does not issue a second number when the same payment is confirmed twice', async () => {
    const { user } = await createTestUser()
    const order = await createTestOrder({ user: user._id, status: 'pending' })

    // The browser confirms, then the webhook redelivers — the ordinary case.
    const first = await markOrderPaid({ orderId: order._id, razorpayPaymentId: 'pay_1' })
    const second = await markOrderPaid({
      orderId: order._id,
      razorpayPaymentId: 'pay_1',
      eventId: 'evt_1',
    })

    expect(second?.changed).toBe(false)
    expect(second?.order.invoiceNumber).toBe(first?.order.invoiceNumber)

    // And the counter was only spent once.
    const counters = await CounterModel.find({})
    expect(counters).toHaveLength(1)
    expect(counters[0]?.seq).toBe(1)
  })

  it('gives two orders paid at the same moment different numbers', async () => {
    const { user } = await createTestUser()
    const orders = await Promise.all([
      createTestOrder({ user: user._id, status: 'pending' }),
      createTestOrder({ user: user._id, status: 'pending' }),
      createTestOrder({ user: user._id, status: 'pending' }),
    ])

    const results = await Promise.all(
      orders.map((order) => markOrderPaid({ orderId: order._id })),
    )

    const numbers = results.map((result) => result!.order.invoiceNumber)
    expect(new Set(numbers).size).toBe(3)
  })

  it('leaves an unpaid order without a number', async () => {
    const { user } = await createTestUser()
    const order = await createTestOrder({ user: user._id, status: 'pending' })

    const stored = await OrderModel.findById(order._id)
    expect(stored?.invoiceNumber).toBeUndefined()
  })
})

describe('GET /orders/:id/invoice', () => {
  it('returns a PDF for a paid order', async () => {
    const { user, token } = await createTestUser()
    const order = await createTestOrder({ user: user._id, status: 'pending' })
    await markOrderPaid({ orderId: order._id, razorpayPaymentId: 'pay_1' })

    const response = await request(app)
      .get(`/orders/${order._id.toString()}/invoice`)
      .set('Authorization', bearer(token))
      .buffer()
      .parse((res, callback) => {
        const chunks: Buffer[] = []
        res.on('data', (chunk: Buffer) => chunks.push(chunk))
        res.on('end', () => callback(null, Buffer.concat(chunks)))
      })

    expect(response.status).toBe(200)
    expect(response.headers['content-type']).toBe('application/pdf')
    expect(response.headers['content-disposition']).toMatch(/^attachment; filename="BE-\d{2}-\d{2}-0001\.pdf"$/)
    // Never cached by a shared proxy: one customer's tax document.
    expect(response.headers['cache-control']).toBe('private, no-store')

    const body = response.body as Buffer
    expect(body.subarray(0, 5).toString()).toBe('%PDF-')
    expect(body.length).toBeGreaterThan(1000)
  })

  it('renders an intra-state order without falling over', async () => {
    const { user, token } = await createTestUser()
    const order = await createTestOrder({
      user: user._id,
      status: 'pending',
      address: TEST_ADDRESS_SAME_STATE,
      items: [
        {
          productId: new Types.ObjectId(),
          name: 'A product with a deliberately long name that has to wrap inside its column',
          slug: 'long-name',
          price: 1499,
          quantity: 2,
          gstRate: 18,
        },
        {
          productId: new Types.ObjectId(),
          name: 'Charger',
          slug: 'charger',
          price: 899,
          quantity: 1,
          hsnCode: '85044090',
          gstRate: 5,
        },
      ],
    })
    await markOrderPaid({ orderId: order._id })

    const response = await request(app)
      .get(`/orders/${order._id.toString()}/invoice`)
      .set('Authorization', bearer(token))
      .buffer()
      .parse((res, callback) => {
        const chunks: Buffer[] = []
        res.on('data', (chunk: Buffer) => chunks.push(chunk))
        res.on('end', () => callback(null, Buffer.concat(chunks)))
      })

    expect(response.status).toBe(200)
    expect((response.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-')
  })

  it('refuses an order that has not been paid for', async () => {
    const { user, token } = await createTestUser()
    const order = await createTestOrder({ user: user._id, status: 'pending' })

    const response = await request(app)
      .get(`/orders/${order._id.toString()}/invoice`)
      .set('Authorization', bearer(token))

    expect(response.status).toBe(409)
    expect(response.body.error.code).toBe('INVOICE_NOT_AVAILABLE')
  })

  it('answers 404 for someone else’s order rather than 403', async () => {
    const mine = await createTestUser()
    const theirs = await createTestUser()
    const order = await createTestOrder({ user: theirs.user._id, status: 'pending' })
    await markOrderPaid({ orderId: order._id })

    const response = await request(app)
      .get(`/orders/${order._id.toString()}/invoice`)
      .set('Authorization', bearer(mine.token))

    // A 403 would confirm the order exists, which is how ids get probed.
    expect(response.status).toBe(404)
  })

  it('requires a signed-in user', async () => {
    const response = await request(app).get(`/orders/${missingId()}/invoice`)
    expect(response.status).toBe(401)
  })
})

describe('GET /admin/orders/:id/invoice', () => {
  it('returns any customer’s invoice to an admin', async () => {
    const customer = await createTestUser()
    const admin = await createTestAdmin()
    const order = await createTestOrder({ user: customer.user._id, status: 'pending' })
    await markOrderPaid({ orderId: order._id })

    const response = await request(app)
      .get(`/admin/orders/${order._id.toString()}/invoice`)
      .set('Authorization', bearer(admin.token))
      .buffer()
      .parse((res, callback) => {
        const chunks: Buffer[] = []
        res.on('data', (chunk: Buffer) => chunks.push(chunk))
        res.on('end', () => callback(null, Buffer.concat(chunks)))
      })

    expect(response.status).toBe(200)
    expect((response.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-')
  })

  it('refuses a signed-in customer', async () => {
    const customer = await createTestUser()
    const order = await createTestOrder({ user: customer.user._id, status: 'pending' })
    await markOrderPaid({ orderId: order._id })

    const response = await request(app)
      .get(`/admin/orders/${order._id.toString()}/invoice`)
      .set('Authorization', bearer(customer.token))

    expect(response.status).toBe(403)
  })
})
