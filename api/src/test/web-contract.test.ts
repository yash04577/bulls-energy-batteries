import { describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import { z } from 'zod'
import {
  adminOrderSchema,
  adminUserSchema,
  productSchema,
  uploadImageResponseSchema,
} from '@store/shared'
import { createApp } from '../app'
import { createTestAdmin, createTestOrder, createTestProduct, createTestUser } from './helpers'

/**
 * Phase 3 task 3.1: every admin response, parsed with the exact schema the
 * web services are typed against.
 *
 * The other 21 routes were checked against a real database by hand; these are
 * here because exercising the admin routes that way would mean promoting an
 * account to admin in production.
 */

/** Cloudinary is mocked: what is under test is the shape the web service reads. */
vi.mock('../services/cloudinary', () => ({
  uploadImage: vi.fn(async () => ({
    url: 'https://res.cloudinary.test/store/products/uploaded.jpg',
    publicId: 'store/products/uploaded',
  })),
  deleteImage: vi.fn(async () => undefined),
  deleteRemovedImages: vi.fn(async () => undefined),
}))

const app = createApp()

const envelope = <T extends z.ZodTypeAny>(inner: T) => z.object({ data: inner })

const paginated = <T extends z.ZodTypeAny>(item: T) =>
  z.object({
    data: z.array(item),
    page: z.number(),
    pageSize: z.number(),
    total: z.number(),
  })

describe('admin responses match the shapes @store/web is typed against', () => {
  it('adminService.listProducts / getProduct — including inactive products', async () => {
    const admin = await createTestAdmin()
    const active = await createTestProduct({ name: '18650 Cell', isActive: true })
    await createTestProduct({ name: 'Hidden Pack', isActive: false })

    const list = await request(app)
      .get('/admin/products')
      .query({ q: '18650', page: 1, pageSize: 20 })
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200)

    expect(() => paginated(productSchema).parse(list.body)).not.toThrow()
    expect(list.body.data).toHaveLength(1)

    const all = await request(app)
      .get('/admin/products')
      .query({ page: 1, pageSize: 20 })
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200)
    expect(all.body.total).toBe(2)

    const one = await request(app)
      .get(`/admin/products/${active._id.toString()}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200)

    expect(() => envelope(productSchema).parse(one.body)).not.toThrow()
  })

  it('adminService.createProduct / updateProduct / deleteProduct', async () => {
    const admin = await createTestAdmin()

    const created = await request(app)
      .post('/admin/products')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        name: 'Contract Check Cell',
        description: 'Created by the web-contract test.',
        price: 49900,
        category: 'Lithium Cells',
        images: [],
        inStock: true,
        isActive: true,
      })
      .expect(201)

    expect(() => envelope(productSchema).parse(created.body)).not.toThrow()
    const id: string = created.body.data.id

    const updated = await request(app)
      .put(`/admin/products/${id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ price: 59900, inStock: false })
      .expect(200)

    expect(() => envelope(productSchema).parse(updated.body)).not.toThrow()
    expect(updated.body.data.price).toBe(59900)

    const deleted = await request(app)
      .delete(`/admin/products/${id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200)

    expect(() => envelope(z.object({ message: z.string() })).parse(deleted.body)).not.toThrow()
  })

  it('adminService.uploadImage — multipart field `file`, as the service sends it', async () => {
    const admin = await createTestAdmin()

    // A 1x1 PNG. The Cloudinary call itself is mocked in setup.ts; what is
    // being checked here is the field name and the response shape.
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    )

    const response = await request(app)
      .post('/admin/uploads')
      .set('Authorization', `Bearer ${admin.token}`)
      .attach('file', png, { filename: 'pixel.png', contentType: 'image/png' })
      // 201, not 200: an upload creates a Cloudinary asset. The client does
      // not care — `apiClient` treats every 2xx the same — but it is worth
      // pinning, because docs/PHASE-2-HANDOFF.md lists it as a 200.
      .expect(201)

    expect(() => envelope(uploadImageResponseSchema).parse(response.body)).not.toThrow()
  })

  it('adminService.listUsers — a User plus orderCount, never a password hash', async () => {
    const admin = await createTestAdmin()
    const customer = await createTestUser({ name: 'Ada Lovelace' })
    await createTestOrder({ user: customer.user._id })

    const response = await request(app)
      .get('/admin/users')
      .query({ q: 'Ada', page: 1, pageSize: 20 })
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200)

    expect(() => paginated(adminUserSchema).parse(response.body)).not.toThrow()
    expect(response.body.data[0].orderCount).toBe(1)
    expect(JSON.stringify(response.body)).not.toContain('passwordHash')
  })

  it('adminService.listOrders / getOrder / updateOrderStatus', async () => {
    const admin = await createTestAdmin()
    const customer = await createTestUser()
    const order = await createTestOrder({ user: customer.user._id, status: 'paid' })
    const id = order._id.toString()

    const list = await request(app)
      .get('/admin/orders')
      .query({ q: customer.email, page: 1, pageSize: 20 })
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200)

    expect(() => paginated(adminOrderSchema).parse(list.body)).not.toThrow()

    const one = await request(app)
      .get(`/admin/orders/${id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200)

    expect(() => envelope(adminOrderSchema).parse(one.body)).not.toThrow()

    const moved = await request(app)
      .patch(`/admin/orders/${id}/status`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ status: 'shipped' })
      .expect(200)

    expect(() => envelope(adminOrderSchema).parse(moved.body)).not.toThrow()
    expect(moved.body.data.status).toBe('shipped')
  })
})
