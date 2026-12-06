import { Types, type HydratedDocument } from 'mongoose'
import type { UserRole } from '@store/shared'
import {
  DEFAULT_GST_RATE,
  DEFAULT_HSN_CODE,
  computeOrderTax,
  type GstRate,
  type OrderStatus,
} from '@store/shared'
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
  hsnCode?: string
  gstRate?: GstRate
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
    price: options.price ?? 499,
    ...(options.compareAtPrice === undefined ? {} : { compareAtPrice: options.compareAtPrice }),
    category: options.category ?? 'Lithium Cells',
    hsnCode: options.hsnCode ?? DEFAULT_HSN_CODE,
    gstRate: options.gstRate ?? DEFAULT_GST_RATE,
    images: options.images ?? [
      { url: `https://example.test/${slug}.jpg`, publicId: `store/products/${slug}`, alt: 'Image' },
    ],
    inStock: options.inStock ?? true,
    isActive: options.isActive ?? true,
    ...(options.createdAt ? { createdAt: options.createdAt } : {}),
  })
}

/**
 * Karnataka, so the default test order is an **inter-state** supply and gets
 * IGST — the seller is in Uttarakhand. `TEST_ADDRESS_SAME_STATE` is the
 * CGST+SGST counterpart.
 */
export const TEST_ADDRESS = {
  fullName: 'Asha Rao',
  phone: '9876543210',
  line1: '12 MG Road',
  city: 'Bengaluru',
  state: 'Karnataka',
  pincode: '560001',
  country: 'India',
}

/** Uttarakhand — the seller's own state, so an intra-state supply. */
export const TEST_ADDRESS_SAME_STATE = {
  ...TEST_ADDRESS,
  city: 'Rudrapur',
  state: 'Uttarakhand',
  pincode: '263153',
}

export interface CreateOrderOptions {
  user: Types.ObjectId
  status?: OrderStatus
  items?: {
    productId: Types.ObjectId
    name: string
    slug: string
    price: number
    quantity: number
    hsnCode?: string
    gstRate?: GstRate
  }[]
  /** Overrides the computed total. Leave unset to get a correctly taxed order. */
  amount?: number
  createdAt?: Date
  razorpayOrderId?: string
  address?: typeof TEST_ADDRESS
  invoiceNumber?: string
  invoiceDate?: Date
}

export async function createTestOrder(
  options: CreateOrderOptions,
): Promise<HydratedDocument<OrderDoc>> {
  const suffix = unique()

  const given = options.items ?? [
    {
      productId: new Types.ObjectId(),
      name: `Ordered Product ${suffix}`,
      slug: `ordered-product-${suffix}`,
      price: 499,
      quantity: 2,
    },
  ]

  const address = options.address ?? TEST_ADDRESS

  // Taxed the same way the controller does it, so a fixture is never a shape
  // the real code could not produce.
  const tax = computeOrderTax({
    lines: given.map((item) => ({
      price: item.price,
      quantity: item.quantity,
      gstRate: item.gstRate ?? DEFAULT_GST_RATE,
    })),
    placeOfSupplyState: address.state,
  })

  const items = given.map((item, index) => ({
    ...item,
    hsnCode: item.hsnCode ?? DEFAULT_HSN_CODE,
    gstRate: item.gstRate ?? DEFAULT_GST_RATE,
    taxPaise: tax.lines[index]!.taxPaise,
  }))

  return OrderModel.create({
    user: options.user,
    items,
    amount: options.amount ?? tax.amount,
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
    currency: 'INR',
    address,
    status: options.status ?? 'pending',
    ...(options.razorpayOrderId ? { razorpayOrderId: options.razorpayOrderId } : {}),
    ...(options.createdAt ? { createdAt: options.createdAt } : {}),
    ...(options.invoiceNumber ? { invoiceNumber: options.invoiceNumber } : {}),
    ...(options.invoiceDate ? { invoiceDate: options.invoiceDate } : {}),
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
