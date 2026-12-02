import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createApp } from '../app'
import { createTestProduct } from '../test/helpers'

const app = createApp()

/** Products listed newest-first are seeded oldest-first. */
function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000)
}

describe('GET /products', () => {
  it('lists active products newest first, with the pagination envelope', async () => {
    await createTestProduct({ name: 'Older', createdAt: daysAgo(3) })
    await createTestProduct({ name: 'Newer', createdAt: daysAgo(1) })

    const response = await request(app).get('/products')

    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({ page: 1, pageSize: 12, total: 2 })
    expect(response.body.data.map((p: { name: string }) => p.name)).toEqual(['Newer', 'Older'])
  })

  it('hides inactive products entirely', async () => {
    await createTestProduct({ name: 'Visible' })
    await createTestProduct({ name: 'Hidden', isActive: false })

    const response = await request(app).get('/products')

    expect(response.body.total).toBe(1)
    expect(response.body.data[0].name).toBe('Visible')
  })

  it('still lists an out-of-stock product, which just cannot be ordered', async () => {
    await createTestProduct({ name: 'Sold Out', inStock: false })

    const response = await request(app).get('/products')

    expect(response.body.total).toBe(1)
    expect(response.body.data[0].inStock).toBe(false)
  })

  it('filters by category', async () => {
    await createTestProduct({ category: 'Chargers' })
    await createTestProduct({ category: 'Lithium Cells' })

    const response = await request(app).get('/products').query({ category: 'Chargers' })

    expect(response.body.total).toBe(1)
    expect(response.body.data[0].category).toBe('Chargers')
  })

  it('filters by a price range in rupees', async () => {
    await createTestProduct({ name: 'Cheap', price: 100 })
    await createTestProduct({ name: 'Mid', price: 500 })
    await createTestProduct({ name: 'Dear', price: 900 })

    const response = await request(app)
      .get('/products')
      .query({ minPrice: 200, maxPrice: 600 })

    expect(response.body.data.map((p: { name: string }) => p.name)).toEqual(['Mid'])
  })

  it('searches name and description, case-insensitively', async () => {
    await createTestProduct({ name: 'Molicel P42A 21700 Cell' })
    await createTestProduct({ name: 'Charger', description: 'A charger for Molicel packs.' })
    await createTestProduct({ name: 'Unrelated Spot Welder' })

    const response = await request(app).get('/products').query({ q: 'molicel' })

    expect(response.body.total).toBe(2)
  })

  it('matches a partial word, not just a whole token', async () => {
    await createTestProduct({ name: 'Lithium Cells 18650', category: 'Lithium Cells' })
    await createTestProduct({ name: 'Unrelated Spot Welder', category: 'Chargers' })

    const response = await request(app).get('/products').query({ q: 'lith' })

    expect(response.body.total).toBe(1)
    expect(response.body.data[0].name).toBe('Lithium Cells 18650')
  })

  it('sorts by price and name on request', async () => {
    await createTestProduct({ name: 'Beta', price: 300 })
    await createTestProduct({ name: 'Alpha', price: 100 })
    await createTestProduct({ name: 'Gamma', price: 200 })

    const ascending = await request(app).get('/products').query({ sort: 'price_asc' })
    const descending = await request(app).get('/products').query({ sort: 'price_desc' })
    const byName = await request(app).get('/products').query({ sort: 'name_asc' })

    expect(ascending.body.data.map((p: { price: number }) => p.price)).toEqual([
      100, 200, 300,
    ])
    expect(descending.body.data.map((p: { price: number }) => p.price)).toEqual([
      300, 200, 100,
    ])
    expect(byName.body.data.map((p: { name: string }) => p.name)).toEqual([
      'Alpha',
      'Beta',
      'Gamma',
    ])
  })

  it('paginates, reporting the full total on every page', async () => {
    for (let i = 0; i < 5; i += 1) {
      await createTestProduct({ name: `Product ${i}`, createdAt: daysAgo(10 - i) })
    }

    const first = await request(app).get('/products').query({ page: 1, pageSize: 2 })
    const last = await request(app).get('/products').query({ page: 3, pageSize: 2 })
    const beyond = await request(app).get('/products').query({ page: 9, pageSize: 2 })

    expect(first.body).toMatchObject({ page: 1, pageSize: 2, total: 5 })
    expect(first.body.data).toHaveLength(2)
    expect(last.body.data).toHaveLength(1)
    expect(beyond.body.data).toEqual([])
    expect(beyond.body.total).toBe(5)
  })

  it('rejects a pageSize above the maximum', async () => {
    const response = await request(app).get('/products').query({ pageSize: 500 })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_ERROR')
  })

  it('finds a product whose name is only digits, which the search box allows', async () => {
    await createTestProduct({ name: '18650 Cell Holder' })

    const response = await request(app).get('/products').query({ q: '18650' })

    expect(response.body.total).toBe(1)
  })
})

describe('GET /products?ids=', () => {
  it('resolves cart lines in the order asked for', async () => {
    const first = await createTestProduct({ name: 'First' })
    const second = await createTestProduct({ name: 'Second' })

    const response = await request(app)
      .get('/products')
      .query({ ids: `${second._id.toString()},${first._id.toString()}` })

    expect(response.status).toBe(200)
    expect(response.body.data.map((p: { name: string }) => p.name)).toEqual(['Second', 'First'])
  })

  it('omits ids that no longer resolve instead of erroring', async () => {
    const live = await createTestProduct({ name: 'Live' })
    const inactive = await createTestProduct({ name: 'Inactive', isActive: false })

    const response = await request(app)
      .get('/products')
      .query({
        ids: [live._id.toString(), inactive._id.toString(), '65a1c0de0000000000009999', 'junk'].join(
          ',',
        ),
      })

    expect(response.status).toBe(200)
    expect(response.body.data.map((p: { name: string }) => p.name)).toEqual(['Live'])
  })

  it('ignores the other filters when ids is present', async () => {
    const product = await createTestProduct({ category: 'Chargers', price: 900 })

    const response = await request(app)
      .get('/products')
      .query({ ids: product._id.toString(), category: 'Lithium Cells', maxPrice: 10 })

    expect(response.body.data).toHaveLength(1)
  })
})

describe('GET /products/:slug', () => {
  it('returns an active product', async () => {
    await createTestProduct({ slug: 'a-real-product', name: 'A Real Product' })

    const response = await request(app).get('/products/a-real-product')

    expect(response.status).toBe(200)
    expect(response.body.data).toMatchObject({ slug: 'a-real-product', name: 'A Real Product' })
  })

  it('returns 404 for an inactive product, so it looks like it never existed', async () => {
    await createTestProduct({ slug: 'hidden-product', isActive: false })

    const response = await request(app).get('/products/hidden-product')

    expect(response.status).toBe(404)
    expect(response.body.error.code).toBe('NOT_FOUND')
  })

  it('returns 404 for an unknown slug', async () => {
    const response = await request(app).get('/products/no-such-product')

    expect(response.status).toBe(404)
  })

  it('returns 404, not a validation error, for a mistyped slug', async () => {
    // A product URL can be mistyped or come from a stale link. Both of these
    // mean "no such product", which is a 404 page, not a 400.
    const underscores = await request(app).get('/products/Some_Product_Name')
    const spaces = await request(app).get('/products/some%20product')

    expect(underscores.status).toBe(404)
    expect(underscores.body.error.code).toBe('NOT_FOUND')
    expect(spaces.status).toBe(404)
  })
})

describe('GET /categories', () => {
  it('returns the distinct categories of active products, alphabetically', async () => {
    await createTestProduct({ category: 'Lithium Cells' })
    await createTestProduct({ category: 'Chargers' })
    await createTestProduct({ category: 'Chargers' })
    await createTestProduct({ category: 'Hidden Category', isActive: false })

    const response = await request(app).get('/categories')

    expect(response.status).toBe(200)
    expect(response.body.data).toEqual(['Chargers', 'Lithium Cells'])
  })
})
