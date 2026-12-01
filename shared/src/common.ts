import { z } from 'zod'

/** Mongo ObjectId hex string (24 chars). Mocks use the same shape. */
export const idSchema = z.string().regex(/^[0-9a-f]{24}$/, 'Invalid id')

/** ISO-8601 timestamp, always UTC. */
export const isoDateSchema = z.iso.datetime()

/* ------------------------------------------------------------------ */
/* Money                                                               */
/* ------------------------------------------------------------------ */

/**
 * All money is a whole number of **rupees**. ₹499 is `499`.
 *
 * Integer, not decimal, and that is the whole point: money held as a float
 * drifts (`0.1 + 0.2 !== 0.3`), so a large cart can total a paisa off and a
 * comparison can disagree with itself. The cost of that safety is that the
 * store cannot price anything at ₹499.50 — only whole rupees.
 *
 * Razorpay is the one exception and it is not ours to make: its API takes the
 * amount in paise, so `createRazorpayOrder` multiplies by 100 at that
 * boundary and nowhere else.
 */
export const rupeesSchema = z.number().int().nonnegative()

/** Currency is INR only for the MVP. */
export const CURRENCY = 'INR' as const
export const currencySchema = z.literal(CURRENCY)
export type Currency = z.infer<typeof currencySchema>

/*
 * There is no shipping charge in the MVP. Delivery is arranged manually
 * outside the app, so an order total is exactly the sum of its items and
 * nothing is added at checkout.
 */

/* ------------------------------------------------------------------ */
/* Shared field primitives                                             */
/* ------------------------------------------------------------------ */

/**
 * Normalise before validating: in Zod 4 the format check runs ahead of
 * `.trim()`/`.toLowerCase()`, so a padded or upper-case address would be
 * rejected rather than cleaned up. Emails are stored lowercase (section 8).
 */
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254))

export const nameSchema = z.string().trim().min(2, 'Too short').max(100)

/** Indian 10-digit mobile number. */
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number')

/**
 * Phone where it is genuinely optional — on signup and on the profile form.
 *
 * A blank text input posts `''`, not `undefined`, and `''` fails the regex
 * above. Without this, a field labelled "optional" rejects being left empty,
 * which is exactly what it promises you can do. Same spirit as `emailSchema`:
 * normalise first, then validate.
 */
export const optionalPhoneSchema = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  phoneSchema.optional(),
)

/** Indian PIN code. */
export const pincodeSchema = z
  .string()
  .trim()
  .regex(/^[1-9][0-9]{5}$/, 'Enter a valid 6-digit PIN code')

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long')

/* ------------------------------------------------------------------ */
/* Pagination                                                          */
/* ------------------------------------------------------------------ */

export const DEFAULT_PAGE_SIZE = 12
export const MAX_PAGE_SIZE = 60

/** Query params are strings on the wire, so page/pageSize are coerced. */
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
})

export type PaginationQuery = z.infer<typeof paginationQuerySchema>
