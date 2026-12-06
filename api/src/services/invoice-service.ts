import type { HydratedDocument } from 'mongoose'
import { financialYearOf, formatInvoiceNumber } from '@store/shared'
import { logger } from '../config/logger'
import { nextSequence } from '../models/counter'
import { OrderModel, type OrderDoc } from '../models/order'

/**
 * Invoice numbering.
 *
 * Under GST an invoice number must be unique, sequential and unbroken within a
 * financial year, and once issued it cannot be changed. Three consequences
 * shape everything here:
 *
 * 1. The number is allocated **once**, at the moment an order first becomes
 *    paid, and written alongside the date it was issued.
 * 2. It is never recomputed. The invoice PDF reads the stored number; it does
 *    not derive one. A PDF regenerated next year must be byte-identical in
 *    everything that matters.
 * 3. Allocating it must never fail the payment. Money has already moved by the
 *    time this runs, so a numbering problem is logged and left for a human —
 *    it is not allowed to bubble up and turn a successful payment into an
 *    error response.
 */

/** Statuses an order can have had an invoice issued for. */
const INVOICED_STATUSES = ['paid', 'shipped', 'delivered', 'refunded'] as const

/**
 * Whether an invoice may be downloaded for an order.
 *
 * `refunded` is included on purpose: a refund does not unmake the sale, and the
 * original tax invoice remains a real document. (A credit note is the correct
 * counterpart, and is out of scope for the MVP — refunds are issued from the
 * Razorpay dashboard.)
 */
export function hasDownloadableInvoice(order: Pick<OrderDoc, 'status' | 'invoiceNumber'>): boolean {
  return (
    Boolean(order.invoiceNumber) &&
    (INVOICED_STATUSES as readonly string[]).includes(order.status)
  )
}

/**
 * Issues the tax invoice for an order that has just been marked paid.
 *
 * Idempotent in two layers, like `markOrderPaid` itself:
 *
 * - the early return skips an order that already has a number, which covers
 *   the ordinary second caller;
 * - the update only matches an order that *still* has none, so two callers
 *   that both got past the early return cannot both write. The loser's number
 *   is simply discarded, leaving a gap in the sequence.
 *
 * A gap is acceptable; a duplicate is not. The unique index on `invoiceNumber`
 * is the backstop that makes that guarantee structural rather than hopeful.
 */
export async function issueInvoiceNumber(
  order: HydratedDocument<OrderDoc>,
): Promise<HydratedDocument<OrderDoc>> {
  if (order.invoiceNumber) return order

  try {
    const invoiceDate = order.paidAt ?? new Date()
    const financialYear = financialYearOf(invoiceDate)
    const sequence = await nextSequence(`invoice:${financialYear}`)
    const invoiceNumber = formatInvoiceNumber(financialYear, sequence)

    const updated = await OrderModel.findOneAndUpdate(
      // Matching on the field's absence is what makes this safe to race.
      { _id: order._id, invoiceNumber: { $exists: false } },
      { $set: { invoiceNumber, invoiceDate } },
      { returnDocument: 'after' },
    )

    if (!updated) {
      logger.info(
        { orderId: order._id.toString(), discarded: invoiceNumber },
        'Invoice number was already issued by a concurrent caller; discarding this one',
      )
      return (await OrderModel.findById(order._id)) ?? order
    }

    logger.info(
      { orderId: updated._id.toString(), invoiceNumber },
      'Tax invoice issued',
    )
    return updated
  } catch (err) {
    /**
     * The payment succeeded. Whatever went wrong here, the customer's order is
     * paid and must look paid — so this swallows the error and leaves the
     * order without an invoice number, which is visible, fixable, and far
     * better than a 500 on a successful checkout.
     */
    logger.error(
      { err, orderId: order._id.toString() },
      'Could not issue an invoice number for a paid order',
    )
    return order
  }
}
