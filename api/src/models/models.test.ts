import { describe, expect, it } from 'vitest'
import { createTestProduct, createTestUser } from '../test/helpers'
import { OrderModel, toApiOrder } from './order'
import { ResetTokenModel } from './reset-token'
import { ProductModel, toApiProduct } from './product'
import { UserModel, toApiUser } from './user'

/**
 * The models connect, their constraints hold, and the mappers produce exactly
 * the shapes in `@store/shared` — in particular without `passwordHash`.
 */
describe('models', () => {
  it('creates a user and never serialises the password hash', async () => {
    const { user, id } = await createTestUser({ name: 'Asha Rao', phone: '9876543210' })

    const api = toApiUser(user)

    expect(api).toMatchObject({ id, name: 'Asha Rao', role: 'user', phone: '9876543210' })
    expect(api.addresses).toEqual([])
    expect(typeof api.createdAt).toBe('string')
    expect('passwordHash' in api).toBe(false)
  })

  it('does not load the password hash unless it is asked for', async () => {
    const { id } = await createTestUser()

    const withoutHash = await UserModel.findById(id).lean()
    const withHash = await UserModel.findById(id).select('+passwordHash').lean()

    expect(withoutHash?.passwordHash).toBeUndefined()
    expect(typeof withHash?.passwordHash).toBe('string')
  })

  it('enforces a unique email', async () => {
    await createTestUser({ email: 'taken@example.com' })

    await expect(createTestUser({ email: 'taken@example.com' })).rejects.toMatchObject({
      code: 11000,
    })
  })

  it('enforces a unique product slug', async () => {
    await createTestProduct({ slug: 'duplicate-slug' })

    await expect(createTestProduct({ slug: 'duplicate-slug' })).rejects.toMatchObject({
      code: 11000,
    })
  })

  it('maps a product to the contract shape', async () => {
    const product = await createTestProduct({ name: 'Cell', price: 499, compareAtPrice: 599 })

    const api = toApiProduct(product)

    expect(api).toMatchObject({
      name: 'Cell',
      price: 499,
      compareAtPrice: 599,
      inStock: true,
      isActive: true,
    })
    expect(api.images[0]).toMatchObject({ url: expect.any(String), publicId: expect.any(String) })
  })

  it('rejects a price that is not a whole number of rupees', async () => {
    await expect(createTestProduct({ price: 499.5 })).rejects.toThrow(/whole number of rupees/)
  })

  it('finds a product by its text index', async () => {
    await createTestProduct({ name: 'Molicel P42A 21700 Cell' })
    await createTestProduct({ name: 'Unrelated Charger' })

    const found = await ProductModel.find({ $text: { $search: 'Molicel' } }).lean()

    expect(found).toHaveLength(1)
    expect(found[0].name).toContain('Molicel')
  })

  it('stores an order as a snapshot and maps it to the contract shape', async () => {
    const { user, id: userId } = await createTestUser()
    const product = await createTestProduct({ name: 'Original Name', price: 499 })

    const order = await OrderModel.create({
      user: user._id,
      items: [
        {
          productId: product._id,
          name: product.name,
          slug: product.slug,
          price: product.price,
          image: product.images[0]?.url,
          quantity: 2,
          hsnCode: product.hsnCode,
          gstRate: product.gstRate,
          taxPaise: 17_964,
        },
      ],
      amount: 1178,
      tax: {
        subtotal: 998,
        taxKind: 'inter_state',
        placeOfSupply: '29',
        taxPaise: 17_964,
        cgstPaise: 0,
        sgstPaise: 0,
        igstPaise: 17_964,
        roundOffPaise: 36,
      },
      currency: 'INR',
      address: {
        fullName: 'Asha Rao',
        phone: '9876543210',
        line1: '12 MG Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560001',
        country: 'India',
      },
      status: 'pending',
    })

    // Renaming the product must not rewrite history.
    await ProductModel.updateOne({ _id: product._id }, { $set: { name: 'Renamed' } })

    const api = toApiOrder(order)

    expect(api).toMatchObject({ userId, amount: 1178, currency: 'INR', status: 'pending' })
    expect(api.items[0]).toMatchObject({
      name: 'Original Name',
      price: 499,
      quantity: 2,
      // The tax classification is snapshotted alongside the price, for the
      // same reason: an invoice already issued must not be restated.
      hsnCode: '85076000',
      gstRate: 18,
      taxPaise: 17_964,
    })
    expect(api.tax).toMatchObject({ subtotal: 998, taxKind: 'inter_state', igstPaise: 17_964 })
    expect(api.address).toMatchObject({ city: 'Bengaluru', country: 'India' })
    // A snapshot carries no address id.
    expect('id' in api.address).toBe(false)
  })

  it('declares the indexes CLAUDE.md section 8 asks for', async () => {
    await Promise.all([
      ProductModel.init(),
      UserModel.init(),
      OrderModel.init(),
      ResetTokenModel.init(),
    ])

    const names = async (model: { collection: { indexes: () => Promise<{ name?: string }[]> } }) =>
      (await model.collection.indexes()).map((index) => index.name)

    expect(await names(ProductModel)).toEqual(
      expect.arrayContaining(['slug_1', 'category_1', 'product_text', 'isActive_1_createdAt_-1']),
    )
    expect(await names(UserModel)).toEqual(expect.arrayContaining(['email_1']))
    expect(await names(OrderModel)).toEqual(
      expect.arrayContaining(['user_1_createdAt_-1', 'razorpayOrderId_1']),
    )
    expect(await names(ResetTokenModel)).toEqual(
      expect.arrayContaining(['tokenHash_1', 'expiresAt_1']),
    )
  })

  it('refuses an order with no items', async () => {
    const { user } = await createTestUser()

    await expect(
      OrderModel.create({
        user: user._id,
        items: [],
        amount: 0,
        currency: 'INR',
        address: {
          fullName: 'Asha Rao',
          phone: '9876543210',
          line1: '12 MG Road',
          city: 'Bengaluru',
          state: 'Karnataka',
          pincode: '560001',
          country: 'India',
        },
      }),
    ).rejects.toThrow(/at least one item/)
  })
})
