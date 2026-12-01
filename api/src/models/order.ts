import { Schema, model, type Model, type Types } from 'mongoose'
import { CURRENCY, orderStatusSchema, type Order, type OrderItem, type OrderStatus } from '@store/shared'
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
  price: number
  image?: string
  quantity: number
}

export interface OrderDoc {
  _id: Types.ObjectId
  user: Types.ObjectId
  items: OrderItemDoc[]
  /** Always the sum of item price × quantity. No shipping, no discounts. */
  amount: number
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

const orderItemSubSchema = new Schema<OrderItemDoc>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true, maxlength: 140 },
    slug: { type: String, required: true },
    price: rupeesField,
    image: { type: String },
    quantity: { type: Number, required: true, min: 1 },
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
  }
}

export function toApiOrder(doc: OrderDoc): Order {
  return {
    id: doc._id.toString(),
    userId: doc.user.toString(),
    items: doc.items.map(toApiOrderItem),
    amount: doc.amount,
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
