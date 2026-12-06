import {
  DEFAULT_GST_RATE,
  DEFAULT_HSN_CODE,
  SELLER,
  asGstRate,
  computeOrderTax,
  financialYearOf,
  formatInvoiceNumber,
  gstStateCode,
  type OrderStatus,
} from '@store/shared'
import { connectDb, disconnectDb } from '../config/db'
import { logger } from '../config/logger'
import { nextSequence } from '../models/counter'
import { OrderModel } from '../models/order'
import { ProductModel } from '../models/product'

/**
 * `pnpm --filter @store/api backfill:gst [--dry]`
 *
 * One-off, for databases that existed before GST invoicing.
 *
 * It does three things:
 *
 * 1. **Products** without an HSN code or rate get the defaults (8507 60 00 at
 *    18%) so new orders can be taxed at all.
 *
 * 2. **Unpaid orders** (`pending`, `failed`, `cancelled`) get a real tax block
 *    computed the normal way, and their `amount` is *raised* to include GST.
 *    Nothing has been charged, so changing the figure is honest — and a
 *    `pending` order whose amount did not include tax would be paid at the old
 *    total. Orders with a live Razorpay order are left alone and reported,
 *    because the amount at Razorpay cannot be changed from here.
 *
 * 3. **Paid orders** get a tax block derived the other way round: their
 *    `amount` is treated as GST-**inclusive** and the tax is extracted from it.
 *    That is not the model the store now uses, but it is what actually
 *    happened — money was collected with no tax stated, and the law treats
 *    such a sum as inclusive. Restating those orders upwards would claim the
 *    customer paid more than they did. They are also given invoice numbers, in
 *    order of payment date, so the sequence is chronological.
 *
 * **Safe to run twice**: every step skips rows that already carry the fields
 * it writes. Pass `--dry` to see what it would do without writing.
 *
 * Run it once per database, against a backup you can restore.
 */

const DRY_RUN = process.argv.includes('--dry')

/** Statuses where no money has moved, so the total may still be restated. */
const UNCHARGED: OrderStatus[] = ['pending', 'failed', 'cancelled']

/** Statuses that represent a completed sale and so need an invoice number. */
const CHARGED: OrderStatus[] = ['paid', 'shipped', 'delivered', 'refunded']

interface Report {
  productsUpdated: number
  unpaidRestated: number
  unpaidSkipped: { id: string; why: string }[]
  paidBackfilled: number
  invoicesIssued: number
}

async function backfillProducts(report: Report): Promise<void> {
  const products = await ProductModel.find({
    $or: [{ hsnCode: { $exists: false } }, { gstRate: { $exists: false } }],
  })

  for (const product of products) {
    logger.info(
      { productId: product._id.toString(), name: product.name },
      'Product has no tax classification; applying defaults',
    )

    if (!DRY_RUN) {
      await ProductModel.updateOne(
        { _id: product._id },
        { $set: { hsnCode: DEFAULT_HSN_CODE, gstRate: DEFAULT_GST_RATE } },
      )
    }
    report.productsUpdated += 1
  }
}

/** The line shape `computeOrderTax` wants, with defaults for missing fields. */
function taxableLinesOf(order: { items: Array<{ price: number; quantity: number; gstRate?: number }> }) {
  return order.items.map((item) => ({
    price: item.price,
    quantity: item.quantity,
    gstRate: asGstRate(item.gstRate),
  }))
}

async function restateUnpaidOrders(report: Report): Promise<void> {
  const orders = await OrderModel.find({
    tax: { $exists: false },
    status: { $in: UNCHARGED },
  })

  for (const order of orders) {
    const id = order._id.toString()

    /**
     * A pending order with a Razorpay order already created has an amount
     * registered with Razorpay that this script cannot change. Raising our
     * copy would make the two disagree, and the customer would be charged the
     * old total against an order claiming the new one.
     */
    if (order.status === 'pending' && order.razorpayOrderId) {
      report.unpaidSkipped.push({
        id,
        why: 'pending with a live Razorpay order — cancel it, or let it expire, rather than restating it',
      })
      continue
    }

    const tax = computeOrderTax({
      lines: taxableLinesOf(order),
      placeOfSupplyState: order.address.state,
    })

    logger.info(
      { orderId: id, from: order.amount, to: tax.amount },
      'Restating an uncharged order to include GST',
    )

    if (!DRY_RUN) {
      order.items.forEach((item, index) => {
        item.hsnCode = item.hsnCode ?? DEFAULT_HSN_CODE
        item.gstRate = asGstRate(item.gstRate)
        item.taxPaise = tax.lines[index]!.taxPaise
      })
      order.amount = tax.amount
      order.tax = {
        subtotal: tax.subtotal,
        taxKind: tax.taxKind,
        placeOfSupply: tax.placeOfSupply,
        taxPaise: tax.taxPaise,
        cgstPaise: tax.cgstPaise,
        sgstPaise: tax.sgstPaise,
        igstPaise: tax.igstPaise,
        roundOffPaise: tax.roundOffPaise,
      }
      await order.save()
    }

    report.unpaidRestated += 1
  }
}

/**
 * Extracts tax from a total that already includes it.
 *
 * At a single rate `r`, a gross `G` splits as taxable `G × 100 / (100 + r)`
 * and tax `G − taxable`. The taxable value is then rounded to a **whole
 * rupee**, because `subtotal` is stored in rupees like every other net figure,
 * and the tax is taken as whatever is left of `G`.
 *
 * Taking tax as the remainder, rather than recomputing it from the rounded
 * subtotal, is what makes `subtotal × 100 + tax === G` hold exactly with no
 * round-off at all. `G` is the sum the customer actually paid and is not
 * negotiable; the price of keeping it exact is that the implied rate can be a
 * few paise off the nominal one (₹499 at 18% gives a ₹423 base and ₹76.00 of
 * tax, where 18% of ₹423 would be ₹76.14). For a handful of historical orders
 * that is the right trade.
 *
 * Only meaningful when every line shares a rate. Mixed-rate legacy orders are
 * reported and skipped rather than apportioned by guesswork.
 */
function extractInclusiveTax(
  grossPaise: number,
  rate: number,
): { subtotal: number; taxPaise: number } {
  const subtotal = Math.round(grossPaise / (100 + rate))
  return { subtotal, taxPaise: grossPaise - subtotal * 100 }
}

async function backfillPaidOrders(report: Report): Promise<void> {
  const orders = await OrderModel.find({
    tax: { $exists: false },
    status: { $in: CHARGED },
  }).sort({ paidAt: 1, createdAt: 1 })

  for (const order of orders) {
    const id = order._id.toString()
    const rates = new Set(order.items.map((item) => asGstRate(item.gstRate)))

    if (rates.size !== 1) {
      report.unpaidSkipped.push({
        id,
        why: 'paid order mixes GST rates — the inclusive split is ambiguous, fix it by hand',
      })
      continue
    }

    const rate = [...rates][0]!
    const grossPaise = order.amount * 100
    const { subtotal, taxPaise } = extractInclusiveTax(grossPaise, rate)

    const placeOfSupply = gstStateCode(order.address.state) ?? '97'
    const intraState = placeOfSupply === SELLER.stateCode
    const cgstPaise = intraState ? Math.floor(taxPaise / 2) : 0

    /** Zero by construction — see `extractInclusiveTax`. */
    const roundOffPaise = grossPaise - (subtotal * 100 + taxPaise)

    if (taxPaise < 0) {
      report.unpaidSkipped.push({ id, why: 'inclusive split produced negative tax' })
      continue
    }

    logger.info(
      { orderId: id, amount: order.amount, rate, taxPaise },
      'Backfilling a paid order, treating its total as GST-inclusive',
    )

    if (!DRY_RUN) {
      // Line tax, apportioned by line value, with the remainder on the last
      // line so the lines sum to the order's tax exactly.
      let allocated = 0
      order.items.forEach((item, index) => {
        const isLast = index === order.items.length - 1
        const share = isLast
          ? taxPaise - allocated
          : Math.round((taxPaise * item.price * item.quantity) / subtotal)
        allocated += share

        item.hsnCode = item.hsnCode ?? DEFAULT_HSN_CODE
        item.gstRate = rate
        item.taxPaise = share
      })

      order.tax = {
        subtotal,
        taxKind: intraState ? 'intra_state' : 'inter_state',
        placeOfSupply,
        taxPaise,
        cgstPaise,
        sgstPaise: intraState ? taxPaise - cgstPaise : 0,
        igstPaise: intraState ? 0 : taxPaise,
        roundOffPaise,
      }

      if (!order.invoiceNumber) {
        const invoiceDate = order.paidAt ?? order.createdAt
        const financialYear = financialYearOf(invoiceDate)
        order.invoiceNumber = formatInvoiceNumber(
          financialYear,
          await nextSequence(`invoice:${financialYear}`),
        )
        order.invoiceDate = invoiceDate
        report.invoicesIssued += 1
      }

      await order.save()
    } else if (!order.invoiceNumber) {
      report.invoicesIssued += 1
    }

    report.paidBackfilled += 1
  }
}

async function main(): Promise<void> {
  await connectDb()

  const report: Report = {
    productsUpdated: 0,
    unpaidRestated: 0,
    unpaidSkipped: [],
    paidBackfilled: 0,
    invoicesIssued: 0,
  }

  await backfillProducts(report)
  await restateUnpaidOrders(report)
  await backfillPaidOrders(report)

  logger.info(
    {
      dryRun: DRY_RUN,
      productsUpdated: report.productsUpdated,
      unpaidRestated: report.unpaidRestated,
      paidBackfilled: report.paidBackfilled,
      invoicesIssued: report.invoicesIssued,
      skipped: report.unpaidSkipped.length,
    },
    DRY_RUN ? 'GST backfill (dry run) complete' : 'GST backfill complete',
  )

  for (const skipped of report.unpaidSkipped) {
    logger.warn(skipped, 'Skipped an order')
  }

  await disconnectDb()
}

main().catch((err) => {
  logger.error({ err }, 'GST backfill failed')
  process.exit(1)
})
