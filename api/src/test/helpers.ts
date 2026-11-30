import { Types, type HydratedDocument } from 'mongoose'
import type { UserRole } from '@store/shared'
import type { OrderStatus } from '@store/shared'
import { OrderModel, type OrderDoc } from '../models/order'
import { ProductModel, type ProductDoc } from '../models/product'
import { UserModel, type UserDoc } from '../models/user'
import { hashPassword } from '../utils/password'
import { signToken } from '../utils/jwt'

/**
 * Fixtures for the integration tests. Everything they create is wiped between
 * tests by `setup.ts`, so each test can assume an empty database.
 */

let counter = 0
const unique = () => `${Date.now().toString(36)}-${(counter += 1)}`

export const TEST_PASSWORD = 'correct-horse-battery'

export interface CreateUserOptions {
  name?: string
  email?: string
  password?: string
  role?: UserRole
  phone?: string
}

export interface TestUser {
  user: HydratedDocument<UserDoc>
  id: string
  email: string
  /** The plain password, for tests that sign in again. */
  password: string
  token: string
}

export async function createTestUser(options: CreateUserOptions = {}): Promise<TestUser> {
  const password = options.password ?? TEST_PASSWORD
  const email = options.email ?? `user-${unique()}@example.com`

  const user = await UserModel.create({
    name: options.name ?? 'Test User',
    email,
    passwordHash: await hashPassword(password),
    role: options.role ?? 'user',
    ...(options.phone ? { phone: options.phone } : {}),
    addresses: [],
  })

  const id = user._id.toString()

  return { user, id, email, password, token: signToken({ id, role: user.role }) }
}

export function createTestAdmin(options: Omit<CreateUserOptions, 'role'> = {}): Promise<TestUser> {
  return createTestUser({ ...options, role: 'admin' })
}

export interface CreateProductOptions {
  name?: string
  slug?: string
  description?: string
  price?: number
  compareAtPrice?: number
  category?: string
  images?: { url: string; publicId: string; alt?: string }[]
  inStock?: boolean
  isActive?: boolean
  createdAt?: Date
}

export async function createTestProduct(
  options: CreateProductOptions = {},
): Promise<HydratedDocument<ProductDoc>> {
  const suffix = unique()
  const slug = options.slug ?? `test-product-${suffix}`

  return ProductModel.create({
    name: options.name ?? `Test Product ${suffix}`,
    slug,
    description: options.description ?? 'A product that exists only for a test.',
    price: options.price ?? 49900,
    ...(options.compareAtPrice === undefined ? {} : { compareAtPrice: options.compareAtPrice }),
    category: options.category ?? 'Lithium Cells',
    images: options.images ?? [
      { url: `https://example.test/${slug}.jpg`, publicId: `store/products/${slug}`, alt: 'Image' },
    ],
    inStock: options.inStock ?? true,
    isActive: options.isActive ?? true,
    ...(options.createdAt ? { createdAt: options.createdAt } : {}),
  })
}

export const TEST_ADDRESS = {
  fullName: 'Asha Rao',
  phone: '9876543210',
  line1: '12 MG Road',
  city: 'Bengaluru',
  state: 'Karnataka',
  pincode: '560001',
  country: 'India',
}

export interface CreateOrderOptions {
  user: Types.ObjectId
  status?: OrderStatus
  items?: { productId: Types.ObjectId; name: string; slug: string; price: number; quantity: number }[]
  amount?: number
  createdAt?: Date
  razorpayOrderId?: string
}

export async function createTestOrder(
  options: CreateOrderOptions,
): Promise<HydratedDocument<OrderDoc>> {
  const suffix = unique()

  const items = options.items ?? [
    {
      productId: new Types.ObjectId(),
      name: `Ordered Product ${suffix}`,
      slug: `ordered-product-${suffix}`,
      price: 49900,
      quantity: 2,
    },
  ]

  const amount =
    options.amount ?? items.reduce((sum, item) => sum + item.price * item.quantity, 0)

  return OrderModel.create({
    user: options.user,
    items,
    amount,
    currency: 'INR',
    address: TEST_ADDRESS,
    status: options.status ?? 'pending',
    ...(options.razorpayOrderId ? { razorpayOrderId: options.razorpayOrderId } : {}),
    ...(options.createdAt ? { createdAt: options.createdAt } : {}),
  })
}

/** `Authorization` header for a signed-in request. */
export function bearer(token: string): string {
  return `Bearer ${token}`
}

/** A syntactically valid id that is guaranteed not to exist. */
export function missingId(): string {
  return new Types.ObjectId().toString()
}
