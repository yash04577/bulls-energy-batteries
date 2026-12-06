import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createApp } from '../app'
import { bearer, createTestOrder, createTestUser, missingId } from '../test/helpers'

const app = createApp()

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000)
}

describe('GET /orders', () => {
  it('returns only the signed-in user’s orders, newest first', async () => {
    const mine = await createTestUser()
    const theirs = await createTestUser()

    await createTestOrder({ user: mine.user._id, createdAt: daysAgo(5) })
    await createTestOrder({ user: mine.user._id, createdAt: daysAgo(1) })
    await createTestOrder({ user: theirs.user._id })

    const response = await request(app).get('/orders').set('Authorization', bearer(mine.token))

    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({ page: 1, pageSize: 10, total: 2 })
    expect(response.body.data).toHaveLength(2)
    expect(
      new Date(response.body.data[0].createdAt).getTime(),
    ).toBeGreaterThan(new Date(response.body.data[1].createdAt).getTime())

    for (const order of response.body.data) {
      expect(order.userId).toBe(mine.id)
    }
  })

  it('filters by status', async () => {
    const { user, token } = await createTestUser()
    await createTestOrder({ user: user._id, status: 'pending' })
    await createTestOrder({ user: user._id, status: 'delivered' })

    const response = await request(app)
      .get('/orders')
      .query({ status: 'delivered' })
      .set('Authorization', bearer(token))

    expect(response.body.total).toBe(1)
    expect(response.body.data[0].status).toBe('delivered')
  })

  it('rejects an unknown status rather than ignoring it', async () => {
    const { token } = await createTestUser()

    const response = await request(app)
      .get('/orders')
      .query({ status: 'not-a-status' })
      .set('Authorization', bearer(token))

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_ERROR')
  })

  it('paginates', async () => {
    const { user, token } = await createTestUser()
    for (let i = 0; i < 4; i += 1) {
      await createTestOrder({ user: user._id, createdAt: daysAgo(10 - i) })
    }

    const response = await request(app)
      .get('/orders')
      .query({ page: 2, pageSize: 3 })
      .set('Authorization', bearer(token))

    expect(response.body).toMatchObject({ page: 2, pageSize: 3, total: 4 })
    expect(response.body.data).toHaveLength(1)
  })

  it('needs a token', async () => {
    const response = await request(app).get('/orders')

    expect(response.status).toBe(401)
  })
})

describe('GET /orders/:id', () => {
  it('returns the order with its item and address snapshots', async () => {
    const { user, token } = await createTestUser()
    const order = await createTestOrder({ user: user._id })

    const response = await request(app)
      .get(`/orders/${order._id.toString()}`)
      .set('Authorization', bearer(token))

    expect(response.status).toBe(200)
    expect(response.body.data).toMatchObject({
      id: order._id.toString(),
      // ₹998 net, plus 18% GST (₹179.64), rounded to ₹1,178.
      amount: 1178,
      currency: 'INR',
      status: 'pending',
    })
    expect(response.body.data.items[0]).toMatchObject({ price: 499, quantity: 2 })
    expect(response.body.data.address).toMatchObject({ city: 'Bengaluru' })
  })

  it('returns 404, not 403, for another user’s order', async () => {
    const mine = await createTestUser()
    const theirs = await createTestUser()
    const order = await createTestOrder({ user: theirs.user._id })

    const response = await request(app)
      .get(`/orders/${order._id.toString()}`)
      .set('Authorization', bearer(mine.token))

    expect(response.status).toBe(404)
    expect(response.body.error.code).toBe('NOT_FOUND')
  })

  it('returns 404 for an order that does not exist', async () => {
    const { token } = await createTestUser()

    const response = await request(app)
      .get(`/orders/${missingId()}`)
      .set('Authorization', bearer(token))

    expect(response.status).toBe(404)
  })

  it('needs a token', async () => {
    const { user } = await createTestUser()
    const order = await createTestOrder({ user: user._id })

    const response = await request(app).get(`/orders/${order._id.toString()}`)

    expect(response.status).toBe(401)
  })
})

describe('GET /orders/:id/payment', () => {
  it('reopens Checkout for a pending order, reusing the same Razorpay order', async () => {
    const { user, token } = await createTestUser()
    const order = await createTestOrder({
      user: user._id,
      status: 'pending',
      razorpayOrderId: 'order_RETRY123',
    })

    const response = await request(app)
      .get(`/orders/${order._id.toString()}/payment`)
      .set('Authorization', bearer(token))

    expect(response.status).toBe(200)
    expect(response.body.data).toMatchObject({
      orderId: order._id.toString(),
      // The same Razorpay order, not a new one — the webhook already knows it.
      razorpayOrderId: 'order_RETRY123',
      amount: order.amount,
      currency: 'INR',
    })
    expect(response.body.data.keyId).toBeTruthy()
  })

  it('is payable again after a declined attempt left the order failed', async () => {
    const { user, token } = await createTestUser()
    const order = await createTestOrder({
      user: user._id,
      status: 'failed',
      razorpayOrderId: 'order_RETRY456',
    })

    const response = await request(app)
      .get(`/orders/${order._id.toString()}/payment`)
      .set('Authorization', bearer(token))

    expect(response.status).toBe(200)
  })

  it('refuses an order that is already paid', async () => {
    const { user, token } = await createTestUser()
    const order = await createTestOrder({
      user: user._id,
      status: 'paid',
      razorpayOrderId: 'order_DONE789',
    })

    const response = await request(app)
      .get(`/orders/${order._id.toString()}/payment`)
      .set('Authorization', bearer(token))

    expect(response.status).toBe(409)
    expect(response.body.error.code).toBe('ORDER_NOT_PAYABLE')
  })

  it('refuses an order whose Razorpay order was never created', async () => {
    const { user, token } = await createTestUser()
    const order = await createTestOrder({ user: user._id, status: 'pending' })

    const response = await request(app)
      .get(`/orders/${order._id.toString()}/payment`)
      .set('Authorization', bearer(token))

    expect(response.status).toBe(409)
    expect(response.body.error.code).toBe('ORDER_NOT_PAYABLE')
  })

  it("is a 404 for someone else's order, so ids cannot be probed", async () => {
    const { user } = await createTestUser()
    const other = await createTestUser()
    const order = await createTestOrder({
      user: user._id,
      status: 'pending',
      razorpayOrderId: 'order_PRIVATE',
    })

    const response = await request(app)
      .get(`/orders/${order._id.toString()}/payment`)
      .set('Authorization', bearer(other.token))

    expect(response.status).toBe(404)
  })

  it('is a 404 for an order that does not exist', async () => {
    const { token } = await createTestUser()

    const response = await request(app)
      .get(`/orders/${missingId()}/payment`)
      .set('Authorization', bearer(token))

    expect(response.status).toBe(404)
  })

  it('requires a token', async () => {
    const { user } = await createTestUser()
    const order = await createTestOrder({ user: user._id, status: 'pending' })

    const response = await request(app).get(`/orders/${order._id.toString()}/payment`)

    expect(response.status).toBe(401)
  })
})
