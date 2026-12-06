import {
  computeOrderTax,
  financialYearOf,
  formatInvoiceNumber,
  type AddressSnapshot,
  type Order,
  type OrderItem,
  type OrderStatus,
} from '@store/shared'
import { daysAgo, orderId } from './ids'
import { mockProducts } from './products'
import { mockUsers } from './users'

/**
 * 20 mock orders in varied statuses.
 *
 * `amount` and the whole tax block are *computed* from the item snapshots by
 * the same `computeOrderTax` the API uses, rather than hand-written, so the
 * mock data can never disagree with itself the way typed-in numbers eventually
 * do. There is no shipping line: delivery is arranged manually, so the total
 * is the sum of the items plus GST and nothing else.
 *
 * Items are snapshots, exactly as the real API stores them
 * (CLAUDE.md section 6.6).
 */

type OrderSeed = {
  userIndex: number
  /** [product index (0-based), quantity] pairs. */
  lines: [number, number][]
  status: OrderStatus
  daysAgo: number
}

const SEEDS: OrderSeed[] = [
  { userIndex: 1, lines: [[0, 8]], status: 'delivered', daysAgo: 96 },
  {
    userIndex: 2,
    lines: [
      [6, 1],
      [12, 1],
    ],
    status: 'delivered',
    daysAgo: 88,
  },
  {
    userIndex: 4,
    lines: [
      [20, 2],
      [21, 1],
    ],
    status: 'delivered',
    daysAgo: 81,
  },
  { userIndex: 3, lines: [[8, 1]], status: 'delivered', daysAgo: 74 },
  {
    userIndex: 7,
    lines: [
      [1, 20],
      [18, 1],
    ],
    status: 'delivered',
    daysAgo: 67,
  },
  { userIndex: 5, lines: [[7, 1]], status: 'refunded', daysAgo: 61 },
  {
    userIndex: 1,
    lines: [
      [22, 1],
      [20, 1],
    ],
    status: 'cancelled',
    daysAgo: 55,
  },
  {
    userIndex: 8,
    lines: [
      [5, 13],
      [19, 1],
    ],
    status: 'shipped',
    daysAgo: 48,
  },
  { userIndex: 6, lines: [[15, 1]], status: 'shipped', daysAgo: 41 },
  { userIndex: 10, lines: [[23, 2]], status: 'shipped', daysAgo: 35 },
  {
    userIndex: 11,
    lines: [
      [2, 16],
      [19, 1],
    ],
    status: 'shipped',
    daysAgo: 29,
  },
  { userIndex: 1, lines: [[21, 1]], status: 'failed', daysAgo: 24 },
  { userIndex: 9, lines: [[10, 1]], status: 'paid', daysAgo: 19 },
  {
    userIndex: 13,
    lines: [
      [13, 1],
      [17, 1],
    ],
    status: 'paid',
    daysAgo: 15,
  },
  { userIndex: 2, lines: [[4, 4]], status: 'paid', daysAgo: 11 },
  {
    userIndex: 4,
    lines: [
      [3, 4],
      [14, 1],
    ],
    status: 'paid',
    daysAgo: 8,
  },
  { userIndex: 12, lines: [[16, 1]], status: 'paid', daysAgo: 6 },
  { userIndex: 1, lines: [[9, 2]], status: 'paid', daysAgo: 4 },
  { userIndex: 14, lines: [[11, 1]], status: 'pending', daysAgo: 2 },
  // Line 23 is a since-delisted product: order history keeps rendering from
  // the snapshot even after the product is deactivated.
  { userIndex: 1, lines: [[23, 1]], status: 'pending', daysAgo: 1 },
]

/** Statuses that mean money was successfully taken. */
const PAID_STATUSES: OrderStatus[] = ['paid', 'shipped', 'delivered', 'refunded']

function fallbackAddress(fullName: string, phone: string): AddressSnapshot {
  return {
    fullName,
    phone,
    line1: '1 Mahatma Gandhi Road',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560001',
    country: 'India',
  }
}

/** The snapshot without its tax, which depends on the order's destination. */
function toSnapshot(
  productIndex: number,
  quantity: number,
): Omit<OrderItem, 'taxPaise'> {
  const product = mockProducts[productIndex]
  if (!product) throw new Error(`Mock order references missing product ${productIndex}`)

  return {
    productId: product.id,
    name: product.name,
    slug: product.slug,
    price: product.price,
    ...(product.images[0] ? { image: product.images[0].url } : {}),
    quantity,
    hsnCode: product.hsnCode,
    gstRate: product.gstRate,
  }
}

function buildOrder(seed: OrderSeed, index: number): Order {
  const user = mockUsers[seed.userIndex]
  if (!user) throw new Error(`Mock order references missing user ${seed.userIndex}`)

  const lines = seed.lines.map(([productIndex, quantity]) => toSnapshot(productIndex, quantity))

  const saved = user.addresses.find((a) => a.isDefault) ?? user.addresses[0]
  const address: AddressSnapshot = saved
    ? {
        ...(saved.label === undefined ? {} : { label: saved.label }),
        fullName: saved.fullName,
        phone: saved.phone,
        line1: saved.line1,
        ...(saved.line2 === undefined ? {} : { line2: saved.line2 }),
        city: saved.city,
        state: saved.state,
        pincode: saved.pincode,
        country: saved.country,
      }
    : fallbackAddress(user.name, user.phone ?? '9800000000')

  const createdAt = daysAgo(seed.daysAgo)
  const isPaid = PAID_STATUSES.includes(seed.status)
  const n = index + 1

  // The same function the API calls, from the same snapshots, so a mock order
  // is never a shape the real flow could not produce.
  const tax = computeOrderTax({
    lines: lines.map((line) => ({
      price: line.price,
      quantity: line.quantity,
      gstRate: line.gstRate,
    })),
    placeOfSupplyState: address.state,
  })

  const items: OrderItem[] = lines.map((line, i) => ({
    ...line,
    taxPaise: tax.lines[i]!.taxPaise,
  }))

  return {
    id: orderId(n),
    userId: user.id,
    items,
    amount: tax.amount,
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
    status: seed.status,
    // A pending order has a Razorpay order but no payment yet; a failed one
    // got as far as an attempt. Both match what the real flow leaves behind.
    razorpayOrderId: `order_MOCK${String(n).padStart(10, '0')}`,
    ...(isPaid
      ? {
          razorpayPaymentId: `pay_MOCK${String(n).padStart(10, '0')}`,
          paidAt: daysAgo(seed.daysAgo),
          // An invoice exists exactly when an order has been paid for, which
          // is what the download button keys off.
          invoiceNumber: formatInvoiceNumber(
            financialYearOf(new Date(daysAgo(seed.daysAgo))),
            n,
          ),
          invoiceDate: daysAgo(seed.daysAgo),
        }
      : {}),
    createdAt,
    updatedAt: createdAt,
  }
}

export const mockOrders: Order[] = SEEDS.map(buildOrder)
