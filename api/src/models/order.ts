import { Schema, model, type Model, type Types } from 'mongoose'
import {
  CURRENCY,
  GST_RATES,
  asGstRate,
  orderStatusSchema,
  taxKindSchema,
  type Order,
  type OrderItem,
  type OrderStatus,
  type OrderTax,
  type TaxKind,
} from '@store/shared'
import { addressFields, rupeesField, toApiAddressSnapshot, type AddressFields } from './common'

/**
 * A line on an order: a snapshot taken when the order was placed, so renaming,
 * repricing or deleting the product later cannot rewrite history
 * (CLAUDE.md section 6.6).
 */
export interface OrderItemDoc {
  productId: Types.ObjectId
  name: string
  slug: string
  /** Whole rupees, excluding GST. */
  price: number
  image?: string
  quantity: number
  /** Tariff heading and rate as they stood when the order was placed. */
  hsnCode: string
  gstRate: number
  /** GST on this line, in paise. */
  taxPaise: number
}

/**
 * The order's tax position, frozen at purchase. Mirrors `orderTaxSchema` in
 * `@store/shared`; every figure but `subtotal` is in paise, because GST on a
 * whole-rupee price is almost never a whole rupee.
 */
export interface OrderTaxDoc {
  subtotal: number
  taxKind: TaxKind
  placeOfSupply: string
  taxPaise: number
  cgstPaise: number
  sgstPaise: number
  igstPaise: number
  roundOffPaise: number
}

export interface OrderDoc {
  _id: Types.ObjectId
  user: Types.ObjectId
  items: OrderItemDoc[]
  /**
   * What the customer is charged, in whole rupees: net subtotal + GST +
   * round-off. No shipping, no discounts.
   */
  amount: number
  /** Absent only on orders placed before GST invoicing existed. */
  tax?: OrderTaxDoc
  /** Allocated once, when the order is first marked paid. Never reused. */
  invoiceNumber?: string
  invoiceDate?: Date
  currency: typeof CURRENCY
  address: AddressFields
  status: OrderStatus
  razorpayOrderId?: string
  razorpayPaymentId?: string
  paidAt?: Date
  /**
   * Razorpay event ids already applied to this order. The webhook is the source
   * of truth and may deliver the same event more than once, so it checks this
   * list before acting (CLAUDE.md section 6.4).
   */
  webhookEventIds: string[]
  createdAt: Date
  updatedAt: Date
}

/**
 * Paise are a finer unit than the rest of the system uses, but they are still
 * an integer. A fractional paisa means a float got in somewhere upstream, and
 * that is worth catching at the database rather than on a printed invoice.
 */
const paiseValidator = {
  validator: Number.isInteger,
  message: '{PATH} must be a whole number of paise',
}

const orderItemSubSchema = new Schema<OrderItemDoc>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true, maxlength: 140 },
    slug: { type: String, required: true },
    price: rupeesField,
    image: { type: String },
    quantity: { type: Number, required: true, min: 1 },
    hsnCode: { type: String, required: true },
    gstRate: { type: Number, required: true, enum: [...GST_RATES] },
    /**
     * Paise, and deliberately not `rupeesField`: this is the one kind of money
     * in the system that cannot be a whole rupee.
     */
    taxPaise: { type: Number, required: true, min: 0, validate: paiseValidator },
  },
  { _id: false },
)

const orderTaxSubSchema = new Schema<OrderTaxDoc>(
  {
    subtotal: rupeesField,
    taxKind: { type: String, required: true, enum: [...taxKindSchema.options] },
    placeOfSupply: { type: String, required: true, match: /^\d{2}$/ },
    taxPaise: { type: Number, required: true, min: 0, validate: paiseValidator },
    cgstPaise: { type: Number, required: true, min: 0, validate: paiseValidator },
    sgstPaise: { type: Number, required: true, min: 0, validate: paiseValidator },
    igstPaise: { type: Number, required: true, min: 0, validate: paiseValidator },
    /** Signed, and never more than half a rupee either way. */
    roundOffPaise: {
      type: Number,
      required: true,
      min: -49,
      max: 50,
      validate: paiseValidator,
    },
  },
  { _id: false },
)

const addressSnapshotSubSchema = new Schema<AddressFields>(addressFields, { _id: false })

const orderSchema = new Schema<OrderDoc>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    items: {
      type: [orderItemSubSchema],
      required: true,
      validate: {
        validator: (items: OrderItemDoc[]) => items.length > 0,
        message: 'An order must have at least one item',
      },
    },
    amount: rupeesField,
    tax: { type: orderTaxSubSchema, required: false },
    /**
     * Sparse-unique: an order has no invoice number until it is paid, and no
     * two orders may ever share one. The index is what makes a double
     * allocation fail loudly instead of quietly duplicating a tax document.
     */
    invoiceNumber: { type: String, unique: true, sparse: true },
    invoiceDate: { type: Date },
    currency: { type: String, required: true, enum: [CURRENCY], default: CURRENCY },
    address: { type: addressSnapshotSubSchema, required: true },
    status: {
      type: String,
      required: true,
      enum: [...orderStatusSchema.options],
      default: 'pending',
      index: true,
    },
    /**
     * Sparse because an order exists for a moment before its Razorpay order
     * does; unique so one Razorpay order can never map to two of ours, which
     * is what makes the webhook's lookup unambiguous.
     */
    razorpayOrderId: { type: String, unique: true, sparse: true },
    razorpayPaymentId: { type: String },
    paidAt: { type: Date },
    webhookEventIds: { type: [String], default: [] },
  },
  { timestamps: true },
)

/** Order history: one user's orders, newest first (CLAUDE.md section 8). */
orderSchema.index({ user: 1, createdAt: -1 })

export const OrderModel: Model<OrderDoc> = model<OrderDoc>('Order', orderSchema)

function toApiOrderItem(doc: OrderItemDoc): OrderItem {
  return {
    productId: doc.productId.toString(),
    name: doc.name,
    slug: doc.slug,
    price: doc.price,
    ...(doc.image ? { image: doc.image } : {}),
    quantity: doc.quantity,
    hsnCode: doc.hsnCode,
    gstRate: asGstRate(doc.gstRate),
    taxPaise: doc.taxPaise,
  }
}

function toApiOrderTax(doc: OrderTaxDoc): OrderTax {
  return {
    subtotal: doc.subtotal,
    taxKind: doc.taxKind,
    placeOfSupply: doc.placeOfSupply,
    taxPaise: doc.taxPaise,
    cgstPaise: doc.cgstPaise,
    sgstPaise: doc.sgstPaise,
    igstPaise: doc.igstPaise,
    roundOffPaise: doc.roundOffPaise,
  }
}

export function toApiOrder(doc: OrderDoc): Order {
  return {
    id: doc._id.toString(),
    userId: doc.user.toString(),
    items: doc.items.map(toApiOrderItem),
    amount: doc.amount,
    ...(doc.tax ? { tax: toApiOrderTax(doc.tax) } : {}),
    ...(doc.invoiceNumber ? { invoiceNumber: doc.invoiceNumber } : {}),
    ...(doc.invoiceDate ? { invoiceDate: doc.invoiceDate.toISOString() } : {}),
    currency: doc.currency,
    address: toApiAddressSnapshot(doc.address),
    status: doc.status,
    ...(doc.razorpayOrderId ? { razorpayOrderId: doc.razorpayOrderId } : {}),
    ...(doc.razorpayPaymentId ? { razorpayPaymentId: doc.razorpayPaymentId } : {}),
    ...(doc.paidAt ? { paidAt: doc.paidAt.toISOString() } : {}),
    createdAt: doc.createdAt.toISOString(),
    ...(doc.updatedAt ? { updatedAt: doc.updatedAt.toISOString() } : {}),
  }
}
