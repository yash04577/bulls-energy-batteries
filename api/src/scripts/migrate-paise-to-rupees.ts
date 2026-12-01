import { connectDb, disconnectDb } from '../config/db'
import { logger } from '../config/logger'
import { OrderModel } from '../models/order'
import { ProductModel } from '../models/product'

/**
 * `pnpm --filter @store/api migrate:rupees`
 *
 * One-off: converts money stored as paise to whole rupees, after the switch
 * away from the paise convention.
 *
 * Touches `Product.price` / `compareAtPrice`, and on `Order` both `amount`
 * and every `items[].price` snapshot — orders included, so history keeps
 * showing the same rupee figures it always did rather than 100× them.
 *
 * **Safe to run twice.** Each value is only divided when it is an exact
 * multiple of 100 *and* large enough to have plausibly been paise, and the
 * script reports anything it declined to touch. Pass `--dry` to see what it
 * would do without writing.
 *
 * It does not run itself on deploy. Run it once per database, against a
 * backup you can restore.
 */

const DRY_RUN = process.argv.includes('--dry')

/**
 * The smallest value we are willing to treat as paise.
 *
 * Below this, dividing is more likely to corrupt an already-converted price
 * than to fix one: ₹500 stored as `500` is a real rupee price, and `500 / 100`
 * would silently turn it into ₹5. Every seeded product is at least ₹499, so
 * anything under ₹10,000-as-paise is assumed to be rupees already.
 */
const PAISE_FLOOR = 10_000

interface Tally {
  converted: number
  skipped: { id: string; field: string; value: number; why: string }[]
}

function convert(value: number, id: string, field: string, tally: Tally): number {
  if (!Number.isInteger(value)) {
    tally.skipped.push({ id, field, value, why: 'not an integer' })
    return value
  }
  if (value === 0) return 0
  if (value < PAISE_FLOOR) {
    tally.skipped.push({ id, field, value, why: 'already rupees (below the paise floor)' })
    return value
  }
  if (value % 100 !== 0) {
    // ₹100.50 as paise. Rupees are whole, so this has to round and a person
    // should know which products were affected.
    tally.skipped.push({ id, field, value, why: 'paise remainder — needs a decision' })
    return value
  }
  tally.converted += 1
  return value / 100
}

async function migrateProducts(tally: Tally): Promise<void> {
  const products = await ProductModel.find({})

  for (const product of products) {
    const id = product._id.toString()
    const price = convert(product.price, id, 'price', tally)
    const compareAtPrice =
      product.compareAtPrice === undefined
        ? undefined
        : convert(product.compareAtPrice, id, 'compareAtPrice', tally)

    const unchanged = price === product.price && compareAtPrice === product.compareAtPrice
    if (unchanged || DRY_RUN) continue

    product.price = price
    if (compareAtPrice !== undefined) product.compareAtPrice = compareAtPrice
    await product.save()
  }

  logger.info({ products: products.length }, 'Products examined')
}

async function migrateOrders(tally: Tally): Promise<void> {
  const orders = await OrderModel.find({})

  for (const order of orders) {
    const id = order._id.toString()
    const amount = convert(order.amount, id, 'amount', tally)

    let itemsChanged = false
    for (const item of order.items) {
      const price = convert(item.price, id, `items.price (${item.slug})`, tally)
      if (price !== item.price) {
        item.price = price
        itemsChanged = true
      }
    }

    if ((amount === order.amount && !itemsChanged) || DRY_RUN) continue

    order.amount = amount
    await order.save()
  }

  logger.info({ orders: orders.length }, 'Orders examined')
}

async function main(): Promise<void> {
  await connectDb()

  const tally: Tally = { converted: 0, skipped: [] }
  await migrateProducts(tally)
  await migrateOrders(tally)

  logger.info(
    { converted: tally.converted, skipped: tally.skipped.length, dryRun: DRY_RUN },
    DRY_RUN ? 'Dry run complete — nothing was written' : 'Migration complete',
  )

  for (const s of tally.skipped) {
    logger.warn(s, 'Left alone')
  }
}

main()
  .catch((err: unknown) => {
    logger.error({ err: err instanceof Error ? err.message : err }, 'Migration failed')
    process.exitCode = 1
  })
  .finally(() => disconnectDb())
