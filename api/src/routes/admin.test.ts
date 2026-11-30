import request from 'supertest'
import { describe, expect, it, vi } from 'vitest'
import { createApp } from '../app'
import { ProductModel } from '../models/product'
import {
  bearer,
  createTestAdmin,
  createTestOrder,
  createTestProduct,
  createTestUser,
  missingId,
} from '../test/helpers'

/** Cloudinary is mocked: the tests prove the route's rules, not the CDN's. */
const uploads = vi.hoisted(() => ({ deleted: [] as string[] }))

vi.mock('../services/cloudinary', () => ({
  uploadImage: vi.fn(async () => ({
    url: 'https://res.cloudinary.test/store/products/uploaded.jpg',
    publicId: 'store/products/uploaded',
  })),
  deleteImage: vi.fn(async (publicId: string) => {
    uploads.deleted.push(publicId)
  }),
  deleteRemovedImages: vi.fn(async (before: { publicId: string }[], after: { publicId: string }[]) => {
    const kept = new Set(after.map((image) => image.publicId))
    for (const image of before) {
      if (!kept.has(image.publicId)) uploads.deleted.push(image.publicId)
    }
  }),
}))

const app = createApp()

const NEW_PRODUCT = {
  name: 'Samsung 35E Cell',
  description: 'A workhorse 18650 for pack building.',
  price: 49900,
  category: 'Lithium Cells',
  images: [{ url: 'https://example.test/a.jpg', publicId: 'store/products/a' }],
}

describe('admin access control', () => {
  const routes: [string, string][] = [
    ['get', '/admin/products'],
    ['post', '/admin/products'],
    ['get', '/admin/users'],
    ['get', '/admin/orders'],
  ]

  it.each(routes)('refuses %s %s without a token', async (method, path) => {
    const response = await (request(app) as never as Record<string, (p: string) => request.Test>)
      [method](path)
      .send({})

    expect(response.status).toBe(401)
  })

  it.each(routes)('refuses %s %s for a signed-in non-admin', async (method, path) => {
    const { token } = await createTestUser()

    const response = await (request(app) as never as Record<string, (p: string) => request.Test>)
      [method](path)
      .set('Authorization', bearer(token))
      .send({})

    expect(response.status).toBe(403)
    expect(response.body.error.code).toBe('FORBIDDEN')
  })
})

describe('GET /admin/products', () => {
  it('includes inactive products, unlike the public list', async () => {
    await createTestProduct({ name: 'Live' })
    await createTestProduct({ name: 'Hidden', isActive: false })
    const { token } = await createTestAdmin()

    const response = await request(app)
      .get('/admin/products')
      .set('Authorization', bearer(token))

    expect(response.status).toBe(200)
    expect(response.body.total).toBe(2)
  })

  it('searches name, slug and category', async () => {
    await createTestProduct({ name: 'Molicel P42A', slug: 'molicel-p42a', category: 'Cells' })
    await createTestProduct({ name: 'Charger', slug: 'fast-charger', category: 'Chargers' })
    await createTestProduct({ name: 'Welder', slug: 'spot-welder', category: 'Tools' })
    const { token } = await createTestAdmin()

    const auth = bearer(token)
    const byName = await request(app).get('/admin/products').query({ q: 'Molicel' }).set('Authorization', auth)
    const bySlug = await request(app).get('/admin/products').query({ q: 'spot-welder' }).set('Authorization', auth)
    const byCategory = await request(app).get('/admin/products').query({ q: 'Chargers' }).set('Authorization', auth)

    expect(byName.body.total).toBe(1)
    expect(bySlug.body.total).toBe(1)
    expect(byCategory.body.total).toBe(1)
  })

  it('honours sort and the price range, as route 11 does', async () => {
    await createTestProduct({ name: 'Beta', price: 30000 })
    await createTestProduct({ name: 'Alpha', price: 10000, isActive: false })
    await createTestProduct({ name: 'Gamma', price: 90000 })
    const { token } = await createTestAdmin()

    const auth = bearer(token)
    const byPrice = await request(app)
      .get('/admin/products')
      .query({ sort: 'price_asc' })
      .set('Authorization', auth)
    const inRange = await request(app)
      .get('/admin/products')
      .query({ minPrice: 20000, maxPrice: 50000 })
      .set('Authorization', auth)

    // Sorting still spans inactive products, which only the admin list shows.
    expect(byPrice.body.data.map((p: { price: number }) => p.price)).toEqual([
      10000, 30000, 90000,
    ])
    expect(inRange.body.data.map((p: { name: string }) => p.name)).toEqual(['Beta'])
  })

  it('treats a search containing regex characters as literal text', async () => {
    await createTestProduct({ name: 'Cell (18650)' })
    const { token } = await createTestAdmin()

    const response = await request(app)
      .get('/admin/products')
      .query({ q: '(18650)' })
      .set('Authorization', bearer(token))

    expect(response.status).toBe(200)
    expect(response.body.total).toBe(1)
  })
})

describe('POST /admin/products', () => {
  it('creates a product and derives the slug from the name', async () => {
    const { token } = await createTestAdmin()

    const response = await request(app)
      .post('/admin/products')
      .set('Authorization', bearer(token))
      .send(NEW_PRODUCT)

    expect(response.status).toBe(201)
    expect(response.body.data).toMatchObject({
      name: 'Samsung 35E Cell',
      slug: 'samsung-35e-cell',
      price: 49900,
      inStock: true,
      isActive: true,
    })
  })

  it('makes a derived slug unique rather than failing', async () => {
    await createTestProduct({ slug: 'samsung-35e-cell' })
    const { token } = await createTestAdmin()

    const response = await request(app)
      .post('/admin/products')
      .set('Authorization', bearer(token))
      .send(NEW_PRODUCT)

    expect(response.status).toBe(201)
    expect(response.body.data.slug).toBe('samsung-35e-cell-2')
  })

  it('rejects a slug the admin chose that is already taken', async () => {
    await createTestProduct({ slug: 'taken-slug' })
    const { token } = await createTestAdmin()

    const response = await request(app)
      .post('/admin/products')
      .set('Authorization', bearer(token))
      .send({ ...NEW_PRODUCT, slug: 'taken-slug' })

    expect(response.status).toBe(409)
    expect(response.body.error.code).toBe('SLUG_TAKEN')
  })

  it('rejects a price that is not an integer number of paise', async () => {
    const { token } = await createTestAdmin()

    const response = await request(app)
      .post('/admin/products')
      .set('Authorization', bearer(token))
      .send({ ...NEW_PRODUCT, price: 499.5 })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_ERROR')
  })
})

describe('PUT /admin/products/:id', () => {
  it('updates only the fields sent', async () => {
    const product = await createTestProduct({ name: 'Before', price: 10000 })
    const { token } = await createTestAdmin()

    const response = await request(app)
      .put(`/admin/products/${product._id.toString()}`)
      .set('Authorization', bearer(token))
      .send({ price: 20000 })

    expect(response.status).toBe(200)
    expect(response.body.data).toMatchObject({ name: 'Before', price: 20000 })
  })

  it('deletes images removed from the product, after the save succeeds', async () => {
    uploads.deleted.length = 0
    const product = await createTestProduct({
      images: [
        { url: 'https://example.test/keep.jpg', publicId: 'store/products/keep' },
        { url: 'https://example.test/drop.jpg', publicId: 'store/products/drop' },
      ],
    })
    const { token } = await createTestAdmin()

    const response = await request(app)
      .put(`/admin/products/${product._id.toString()}`)
      .set('Authorization', bearer(token))
      .send({ images: [{ url: 'https://example.test/keep.jpg', publicId: 'store/products/keep' }] })

    expect(response.status).toBe(200)
    expect(uploads.deleted).toEqual(['store/products/drop'])
  })

  it('rejects a slug taken by another product', async () => {
    await createTestProduct({ slug: 'other-product' })
    const product = await createTestProduct({ slug: 'this-product' })
    const { token } = await createTestAdmin()

    const response = await request(app)
      .put(`/admin/products/${product._id.toString()}`)
      .set('Authorization', bearer(token))
      .send({ slug: 'other-product' })

    expect(response.status).toBe(409)
    expect(response.body.error.code).toBe('SLUG_TAKEN')
  })

  it('lets a product keep its own slug', async () => {
    const product = await createTestProduct({ slug: 'this-product' })
    const { token } = await createTestAdmin()

    const response = await request(app)
      .put(`/admin/products/${product._id.toString()}`)
      .set('Authorization', bearer(token))
      .send({ slug: 'this-product', name: 'Renamed' })

    expect(response.status).toBe(200)
    expect(response.body.data).toMatchObject({ slug: 'this-product', name: 'Renamed' })
  })

  it('returns 404 for a product that does not exist', async () => {
    const { token } = await createTestAdmin()

    const response = await request(app)
      .put(`/admin/products/${missingId()}`)
      .set('Authorization', bearer(token))
      .send({ price: 20000 })

    expect(response.status).toBe(404)
  })
})

describe('GET and DELETE /admin/products/:id', () => {
  it('returns an inactive product, which the public route will not', async () => {
    const product = await createTestProduct({ isActive: false })
    const { token } = await createTestAdmin()

    const response = await request(app)
      .get(`/admin/products/${product._id.toString()}`)
      .set('Authorization', bearer(token))

    expect(response.status).toBe(200)
    expect(response.body.data.isActive).toBe(false)
  })

  it('deletes a product and its images', async () => {
    uploads.deleted.length = 0
    const product = await createTestProduct({
      images: [{ url: 'https://example.test/x.jpg', publicId: 'store/products/x' }],
    })
    const { token } = await createTestAdmin()

    const response = await request(app)
      .delete(`/admin/products/${product._id.toString()}`)
      .set('Authorization', bearer(token))

    expect(response.status).toBe(200)
    expect(await ProductModel.countDocuments()).toBe(0)
    expect(uploads.deleted).toEqual(['store/products/x'])
  })

  it('returns 404 when deleting something already gone', async () => {
    const { token } = await createTestAdmin()

    const response = await request(app)
      .delete(`/admin/products/${missingId()}`)
      .set('Authorization', bearer(token))

    expect(response.status).toBe(404)
  })
})

describe('POST /admin/uploads', () => {
  it('accepts an image and returns its url and publicId', async () => {
    const { token } = await createTestAdmin()

    const response = await request(app)
      .post('/admin/uploads')
      .set('Authorization', bearer(token))
      .attach('file', Buffer.from('not really a jpeg, but the mime type is what is checked'), {
        filename: 'cell.jpg',
        contentType: 'image/jpeg',
      })

    expect(response.status).toBe(201)
    expect(response.body.data).toMatchObject({
      url: expect.stringContaining('http'),
      publicId: expect.any(String),
    })
  })

  it('refuses a non-image file', async () => {
    const { token } = await createTestAdmin()

    const response = await request(app)
      .post('/admin/uploads')
      .set('Authorization', bearer(token))
      .attach('file', Buffer.from('%PDF-1.4'), {
        filename: 'invoice.pdf',
        contentType: 'application/pdf',
      })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('UNSUPPORTED_FILE_TYPE')
  })

  it('refuses a file over 5MB', async () => {
    const { token } = await createTestAdmin()

    const response = await request(app)
      .post('/admin/uploads')
      .set('Authorization', bearer(token))
      .attach('file', Buffer.alloc(5 * 1024 * 1024 + 1024), {
        filename: 'huge.png',
        contentType: 'image/png',
      })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('FILE_TOO_LARGE')
  })

  it('refuses an upload from a non-admin', async () => {
    const { token } = await createTestUser()

    const response = await request(app)
      .post('/admin/uploads')
      .set('Authorization', bearer(token))
      .attach('file', Buffer.from('image'), { filename: 'a.jpg', contentType: 'image/jpeg' })

    expect(response.status).toBe(403)
  })
})

describe('GET /admin/users', () => {
  it('returns users with how many orders each has placed', async () => {
    const customer = await createTestUser({ name: 'Asha Rao' })
    await createTestUser({ name: 'Nobody Ordered' })
    await createTestOrder({ user: customer.user._id })
    await createTestOrder({ user: customer.user._id })
    const { token } = await createTestAdmin()

    const response = await request(app).get('/admin/users').set('Authorization', bearer(token))

    expect(response.status).toBe(200)
    const rows: { name: string; orderCount: number }[] = response.body.data
    expect(rows.find((r) => r.name === 'Asha Rao')?.orderCount).toBe(2)
    expect(rows.find((r) => r.name === 'Nobody Ordered')?.orderCount).toBe(0)
  })

  it('never returns a password hash', async () => {
    await createTestUser()
    const { token } = await createTestAdmin()

    const response = await request(app).get('/admin/users').set('Authorization', bearer(token))

    expect(JSON.stringify(response.body)).not.toContain('passwordHash')
    expect(JSON.stringify(response.body)).not.toContain('$2b$')
  })

  it('searches by name and email, and filters by role', async () => {
    await createTestUser({ name: 'Asha Rao', email: 'asha@example.com' })
    await createTestUser({ name: 'Other Person', email: 'other@example.com' })
    const admin = await createTestAdmin()

    const auth = bearer(admin.token)
    const byName = await request(app).get('/admin/users').query({ q: 'Asha' }).set('Authorization', auth)
    const byEmail = await request(app).get('/admin/users').query({ q: 'other@' }).set('Authorization', auth)
    const admins = await request(app).get('/admin/users').query({ role: 'admin' }).set('Authorization', auth)

    expect(byName.body.total).toBe(1)
    expect(byEmail.body.total).toBe(1)
    expect(admins.body.total).toBe(1)
    expect(admins.body.data[0].role).toBe('admin')
  })
})

describe('GET /admin/orders', () => {
  it('returns every order with its customer attached', async () => {
    const customer = await createTestUser({ name: 'Asha Rao', email: 'asha@example.com' })
    await createTestOrder({ user: customer.user._id })
    const { token } = await createTestAdmin()

    const response = await request(app).get('/admin/orders').set('Authorization', bearer(token))

    expect(response.status).toBe(200)
    expect(response.body.data[0].user).toMatchObject({
      id: customer.id,
      name: 'Asha Rao',
      email: 'asha@example.com',
    })
  })

  it('reports a null customer for an order whose account was deleted', async () => {
    const customer = await createTestUser()
    await createTestOrder({ user: customer.user._id })
    const { token } = await createTestAdmin()
    await customer.user.deleteOne()

    const response = await request(app).get('/admin/orders').set('Authorization', bearer(token))

    expect(response.body.data[0].user).toBeNull()
  })

  it('searches by order id and by customer email, and filters by status', async () => {
    const customer = await createTestUser({ email: 'findme@example.com' })
    const other = await createTestUser({ email: 'someone@example.com' })
    const order = await createTestOrder({ user: customer.user._id, status: 'paid' })
    await createTestOrder({ user: other.user._id, status: 'pending' })
    const { token } = await createTestAdmin()

    const auth = bearer(token)
    const byId = await request(app).get('/admin/orders').query({ q: order._id.toString() }).set('Authorization', auth)
    const byEmail = await request(app).get('/admin/orders').query({ q: 'findme@' }).set('Authorization', auth)
    const byStatus = await request(app).get('/admin/orders').query({ status: 'paid' }).set('Authorization', auth)
    const noMatch = await request(app).get('/admin/orders').query({ q: 'nobody@nowhere.test' }).set('Authorization', auth)

    expect(byId.body.total).toBe(1)
    expect(byEmail.body.total).toBe(1)
    expect(byStatus.body.total).toBe(1)
    expect(noMatch.body).toMatchObject({ total: 0, data: [] })
  })
})

describe('PATCH /admin/orders/:id/status', () => {
  it('allows a move the transition map permits', async () => {
    const customer = await createTestUser()
    const order = await createTestOrder({ user: customer.user._id, status: 'paid' })
    const { token } = await createTestAdmin()

    const response = await request(app)
      .patch(`/admin/orders/${order._id.toString()}/status`)
      .set('Authorization', bearer(token))
      .send({ status: 'shipped' })

    expect(response.status).toBe(200)
    expect(response.body.data.status).toBe('shipped')
    expect(response.body.data.user).not.toBeUndefined()
  })

  it.each([
    ['pending', 'paid'],
    ['pending', 'delivered'],
    ['paid', 'failed'],
    ['delivered', 'shipped'],
    ['cancelled', 'paid'],
    ['refunded', 'paid'],
  ])('refuses %s → %s', async (from, to) => {
    const customer = await createTestUser()
    const order = await createTestOrder({
      user: customer.user._id,
      status: from as 'pending',
    })
    const { token } = await createTestAdmin()

    const response = await request(app)
      .patch(`/admin/orders/${order._id.toString()}/status`)
      .set('Authorization', bearer(token))
      .send({ status: to })

    expect(response.status).toBe(409)
    expect(response.body.error.code).toBe('INVALID_STATUS_TRANSITION')
  })

  it('leaves the order untouched when the move is refused', async () => {
    const customer = await createTestUser()
    const order = await createTestOrder({ user: customer.user._id, status: 'pending' })
    const { token } = await createTestAdmin()

    await request(app)
      .patch(`/admin/orders/${order._id.toString()}/status`)
      .set('Authorization', bearer(token))
      .send({ status: 'paid' })

    const after = await request(app)
      .get(`/admin/orders/${order._id.toString()}`)
      .set('Authorization', bearer(token))

    expect(after.body.data.status).toBe('pending')
  })

  it('returns 404 for an order that does not exist', async () => {
    const { token } = await createTestAdmin()

    const response = await request(app)
      .patch(`/admin/orders/${missingId()}/status`)
      .set('Authorization', bearer(token))
      .send({ status: 'shipped' })

    expect(response.status).toBe(404)
  })
})
