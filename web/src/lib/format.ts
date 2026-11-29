/**
 * Formatting helpers. `formatPrice` is the *only* place paise become rupees —
 * everything else in the app (state, props, services) stays in integer paise
 * (CLAUDE.md section 5).
 */

const wholeRupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

const withPaise = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/**
 * Paise → a rupee string, e.g. `49900` → `₹499`, `149950` → `₹1,499.50`.
 * Whole rupees drop the decimals, because `₹499.00` reads like a form field.
 */
export function formatPrice(paise: number): string {
  const rupees = paise / 100
  return paise % 100 === 0 ? wholeRupees.format(rupees) : withPaise.format(rupees)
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
