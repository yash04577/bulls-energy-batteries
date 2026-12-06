import type { HydratedDocument, Types } from 'mongoose'
import type { OrderStatus } from '@store/shared'
import { logger } from '../config/logger'
import { OrderModel, type OrderDoc } from '../models/order'
import { issueInvoiceNumber } from './invoice-service'

/**
 * The one place an order becomes paid.
 *
 * Both `POST /payments/verify` and the Razorpay webhook call this, so the two
 * paths cannot drift apart (CLAUDE.md section 6, API.md route 18). The webhook
 * is the source of truth and must be able to finish an order the browser never
 * confirmed — so this has to be safe to call twice, in either order, possibly
 * at the same time.
 */

/**
 * An order may be paid out of `pending` (the normal case) or out of `failed`.
 *
 * The second one matters: Razorpay fires `payment.failed` per *attempt*, and a
 * customer whose card is declined often retries on the same Razorpay order. If
 * a failed first attempt locked the order out, that successful retry would
 * take their money and leave the order unpaid.
 */
export const PAYABLE_FROM = ['pending', 'failed'] as const

/**
 * Whether Checkout can still be opened for an order. Exported so
 * `GET /orders/:id/payment` and `markOrderPaid` cannot disagree about what
 * "payable" means.
 */
export function isPayable(status: OrderStatus): boolean {
  return (PAYABLE_FROM as readonly OrderStatus[]).includes(status)
}

export interface MarkOrderPaidOptions {
  orderId: Types.ObjectId | string
  /**
   * Optional because not every event that proves payment names one. It is
   * only ever written when present, so a later event that omits it cannot
   * erase the id an earlier one recorded.
   */
  razorpayPaymentId?: string
  /**
   * Razorpay's event id, when this came from a webhook. Recorded on the order
   * so a redelivery of the same event is recognised and ignored.
   */
  eventId?: string
}

export interface MarkOrderPaidResult {
  order: HydratedDocument<OrderDoc>
  /** False when the order was already paid — a replay, not a new payment. */
  changed: boolean
}

/**
 * Marks an order paid. Returns null if there is no such order.
 *
 * Idempotency has two independent layers, because the two callers fail
 * differently:
 *
 * 1. **State** — the update only matches an order that is still payable, so a
 *    second call cannot overwrite `paidAt` or re-fire anything downstream.
 * 2. **Event** — a webhook event id already on the order excludes it from the
 *    match, so a redelivery is a no-op even if the order were somehow payable
 *    again.
 *
 * The check and the write are a single `findOneAndUpdate`, so two concurrent
 * calls cannot both see a payable order and both act on it. Whichever loses
 * the race matches nothing and reports `changed: false`.
 */
export async function markOrderPaid(
  options: MarkOrderPaidOptions,
): Promise<MarkOrderPaidResult | null> {
  const { orderId, razorpayPaymentId, eventId } = options

  const updated = await OrderModel.findOneAndUpdate(
    {
      _id: orderId,
      status: { $in: PAYABLE_FROM },
      ...(eventId ? { webhookEventIds: { $ne: eventId } } : {}),
    },
    {
      $set: {
        status: 'paid',
        paidAt: new Date(),
        ...(razorpayPaymentId ? { razorpayPaymentId } : {}),
      },
      ...(eventId ? { $addToSet: { webhookEventIds: eventId } } : {}),
    },
    { returnDocument: 'after' },
  )

  if (updated) {
    if (!razorpayPaymentId) {
      logger.warn(
        { orderId: updated._id.toString(), eventId },
        'Marked an order paid without a Razorpay payment id',
      )
    }

    logger.info(
      { orderId: updated._id.toString(), razorpayPaymentId, eventId },
      'Order marked paid',
    )

    /**
     * The tax invoice is raised here, hanging off the one atomic transition
     * that can only happen once — so the invoice number is allocated exactly
     * once too, whether the browser or the webhook got here first.
     *
     * It cannot throw: see `issueInvoiceNumber`. The payment has already
     * succeeded and nothing about numbering a document is allowed to undo it.
     */
    const invoiced = await issueInvoiceNumber(updated)

    return { order: invoiced, changed: true }
  }

  // Nothing matched. Either the order does not exist, or it was not payable —
  // which is the normal outcome of the second caller to arrive.
  const existing = await OrderModel.findById(orderId)
  if (!existing) return null

  // Still worth recording the event, so a later redelivery is recognised.
  if (eventId && !existing.webhookEventIds.includes(eventId)) {
    await OrderModel.updateOne({ _id: existing._id }, { $addToSet: { webhookEventIds: eventId } })
    existing.webhookEventIds.push(eventId)
  }

  if (existing.status !== 'paid') {
    // A payment arrived for an order that had been cancelled or refunded. The
    // money is real, so this needs a person: refund it from the dashboard.
    logger.error(
      { orderId: existing._id.toString(), status: existing.status, razorpayPaymentId, eventId },
      'Payment received for an order that cannot be marked paid',
    )
  }

  return { order: existing, changed: false }
}

export interface MarkOrderFailedOptions {
  orderId: Types.ObjectId | string
  eventId?: string
}

/**
 * Records a failed payment attempt.
 *
 * Only ever moves an order out of `pending`: a `payment.failed` for one
 * attempt must not undo a payment that has already succeeded, and webhook
 * events are not guaranteed to arrive in order.
 */
export async function markOrderFailed(
  options: MarkOrderFailedOptions,
): Promise<HydratedDocument<OrderDoc> | null> {
  const { orderId, eventId } = options

  const updated = await OrderModel.findOneAndUpdate(
    {
      _id: orderId,
      status: 'pending',
      ...(eventId ? { webhookEventIds: { $ne: eventId } } : {}),
    },
    {
      $set: { status: 'failed' },
      ...(eventId ? { $addToSet: { webhookEventIds: eventId } } : {}),
    },
    { returnDocument: 'after' },
  )

  if (updated) {
    logger.info({ orderId: updated._id.toString(), eventId }, 'Order marked failed')
    return updated
  }

  const existing = await OrderModel.findById(orderId)
  if (!existing) return null

  if (eventId && !existing.webhookEventIds.includes(eventId)) {
    await OrderModel.updateOne({ _id: existing._id }, { $addToSet: { webhookEventIds: eventId } })
  }

  return existing
}
