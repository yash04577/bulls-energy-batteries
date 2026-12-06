/**
 * Formatting helpers.
 *
 * Money is a whole number of rupees everywhere — database, API, state, props,
 * URLs — so there is no unit conversion left in the app. `formatPrice` only
 * adds the symbol and the Indian digit grouping.
 */

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

/**
 * Rupees → a display string, e.g. `499` → `₹499`, `149950` → `₹1,49,950`.
 * No decimals, because prices are whole rupees and `₹499.00` reads like a
 * form field.
 */
export function formatPrice(amount: number): string {
  return rupees.format(amount)
}

const paise = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/**
 * Paise → a display string with two decimals, e.g. `8982` → `₹89.82`.
 *
 * GST is the one figure in the app that is not a whole rupee — 18% of ₹499 is
 * ₹89.82 — so it is stored and passed around in integer paise and only ever
 * divided here, for display. See `gst.ts` in `@store/shared`.
 */
export function formatPaise(amount: number): string {
  return paise.format(amount / 100)
}

/** Plain decimal rupees for machine consumers, e.g. `"899.00"` in JSON-LD. */
export function priceToDecimalString(amount: number): string {
  return amount.toFixed(2)
}

/** Percentage saved against a compare-at price, rounded down. `null` if there is no saving. */
export function discountPercent(price: number, compareAtPrice?: number): number | null {
  if (!compareAtPrice || compareAtPrice <= price) return null
  return Math.floor(((compareAtPrice - price) / compareAtPrice) * 100)
}

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const dateTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

export function formatDate(iso: string): string {
  return dateFormatter.format(new Date(iso))
}

export function formatDateTime(iso: string): string {
  return dateTimeFormatter.format(new Date(iso))
}

/** `65a10a11000000000000000e` → `#0000000E` — a short, readable order reference. */
export function formatOrderRef(orderId: string): string {
  return `#${orderId.slice(-8).toUpperCase()}`
}
