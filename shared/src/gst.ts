import { z } from 'zod'

/**
 * GST — Indian goods and services tax, and everything needed to raise a
 * compliant tax invoice.
 *
 * Read this before touching any number in here.
 *
 * ## Prices are exclusive of GST
 *
 * A product's `price` is the **net** price. Tax is added on top at checkout,
 * so a ₹499 product is charged at ₹589. This is a deliberate departure from
 * the simpler inclusive model: it means the order total is no longer the sum
 * of its line prices, and the difference is tax.
 *
 * ## Why paise appear here, and only here
 *
 * CLAUDE.md section 5 keeps all money in whole integer rupees, because a float
 * rupee drifts. Tax breaks that rule on its own: 18% of ₹499 is ₹89.82, and no
 * amount of wishing makes it whole. So tax is held in **integer paise** — still
 * an integer, still exact, just a hundred times finer.
 *
 * The charged total stays a whole rupee. The gap between the exact tax-inclusive
 * figure and the rounded total is carried on an explicit **round-off** line,
 * which is what every Indian accounting package (Tally, Zoho, Busy) prints and
 * what the tax authority expects to see. It is never more than 50 paise and it
 * is recorded, not hidden.
 *
 * So the invariant that matters, and that `computeOrderTax` guarantees:
 *
 *     subtotalPaise + taxPaise + roundOffPaise === amount × 100
 *
 * where `amount` is the whole-rupee figure we charge the card.
 */

/* ------------------------------------------------------------------ */
/* Rates                                                               */
/* ------------------------------------------------------------------ */

/**
 * The GST slabs. Not a free number: a rate outside this set is a typo, and a
 * typo in a tax rate is a filing problem months later.
 *
 * Lithium-ion cells and battery packs (HSN 8507) are 18%, which is why that is
 * the default everywhere below.
 */
export const GST_RATES = [0, 5, 12, 18, 28] as const

export type GstRate = (typeof GST_RATES)[number]

export const gstRateSchema = z
  .number()
  .int()
  .refine((rate): rate is GstRate => (GST_RATES as readonly number[]).includes(rate), {
    message: `GST rate must be one of ${GST_RATES.join('%, ')}%`,
  })

export const DEFAULT_GST_RATE: GstRate = 18

/**
 * Narrows a plain number to a slab, falling back to the default.
 *
 * The database stores a `number`, and documents written before this field
 * existed store nothing at all. Rather than scatter casts at every read, this
 * is the one place a stored value becomes a `GstRate` — and an unrecognised
 * one becomes 18% rather than crashing a customer's invoice download.
 */
export function asGstRate(value: number | undefined | null): GstRate {
  return (GST_RATES as readonly number[]).includes(value ?? NaN)
    ? (value as GstRate)
    : DEFAULT_GST_RATE
}

/**
 * HSN code — the tariff heading a product is classified under. Mandatory on a
 * GST invoice, and the thing the rate is actually justified by.
 *
 * 4, 6 or 8 digits; which length is required depends on the seller's turnover,
 * so all three are allowed and the admin types what their accountant tells
 * them.
 */
export const hsnCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{4}(\d{2}(\d{2})?)?$/, 'HSN code must be 4, 6 or 8 digits')

/** Lithium-ion accumulators. The right heading for cells and packs. */
export const DEFAULT_HSN_CODE = '85076000'

/* ------------------------------------------------------------------ */
/* States and place of supply                                          */
/* ------------------------------------------------------------------ */

/**
 * The GST state codes, which are also the first two digits of every GSTIN.
 *
 * This list decides whether a sale is taxed as CGST+SGST or as IGST, so it is
 * not decoration — it is the reason the address `state` field is a fixed
 * choice rather than free text.
 */
export const INDIAN_STATES = [
  { code: '01', name: 'Jammu and Kashmir' },
  { code: '02', name: 'Himachal Pradesh' },
  { code: '03', name: 'Punjab' },
  { code: '04', name: 'Chandigarh' },
  { code: '05', name: 'Uttarakhand' },
  { code: '06', name: 'Haryana' },
  { code: '07', name: 'Delhi' },
  { code: '08', name: 'Rajasthan' },
  { code: '09', name: 'Uttar Pradesh' },
  { code: '10', name: 'Bihar' },
  { code: '11', name: 'Sikkim' },
  { code: '12', name: 'Arunachal Pradesh' },
  { code: '13', name: 'Nagaland' },
  { code: '14', name: 'Manipur' },
  { code: '15', name: 'Mizoram' },
  { code: '16', name: 'Tripura' },
  { code: '17', name: 'Meghalaya' },
  { code: '18', name: 'Assam' },
  { code: '19', name: 'West Bengal' },
  { code: '20', name: 'Jharkhand' },
  { code: '21', name: 'Odisha' },
  { code: '22', name: 'Chhattisgarh' },
  { code: '23', name: 'Madhya Pradesh' },
  { code: '24', name: 'Gujarat' },
  { code: '26', name: 'Dadra and Nagar Haveli and Daman and Diu' },
  { code: '27', name: 'Maharashtra' },
  { code: '29', name: 'Karnataka' },
  { code: '30', name: 'Goa' },
  { code: '31', name: 'Lakshadweep' },
  { code: '32', name: 'Kerala' },
  { code: '33', name: 'Tamil Nadu' },
  { code: '34', name: 'Puducherry' },
  { code: '35', name: 'Andaman and Nicobar Islands' },
  { code: '36', name: 'Telangana' },
  { code: '37', name: 'Andhra Pradesh' },
  { code: '38', name: 'Ladakh' },
] as const

export type IndianStateName = (typeof INDIAN_STATES)[number]['name']

/**
 * Spellings people actually type, mapped to the canonical name above.
 *
 * Several of these are former official names that are still in daily use and
 * still printed on bank statements and ID cards. Rejecting "Orissa" because
 * the state was renamed in 2011 would be pedantry at the checkout page.
 */
const STATE_ALIASES: Record<string, IndianStateName> = {
  uttaranchal: 'Uttarakhand',
  orissa: 'Odisha',
  pondicherry: 'Puducherry',
  pondichery: 'Puducherry',
  'jammu kashmir': 'Jammu and Kashmir',
  'j k': 'Jammu and Kashmir',
  'new delhi': 'Delhi',
  'nct of delhi': 'Delhi',
  'delhi ncr': 'Delhi',
  'national capital territory of delhi': 'Delhi',
  'daman and diu': 'Dadra and Nagar Haveli and Daman and Diu',
  'dadra and nagar haveli': 'Dadra and Nagar Haveli and Daman and Diu',
  'tamilnadu': 'Tamil Nadu',
  'chattisgarh': 'Chhattisgarh',
  'uttarpradesh': 'Uttar Pradesh',
  'andaman nicobar': 'Andaman and Nicobar Islands',
  'andaman and nicobar': 'Andaman and Nicobar Islands',
}

/**
 * Reduces a typed state to a comparison key: lowercase, `&` spelled out,
 * punctuation gone, runs of whitespace collapsed.
 *
 * "JAMMU & KASHMIR", "jammu and kashmir" and "Jammu  and  Kashmir" all land on
 * the same key, so the same place is not taxed two different ways depending on
 * how someone typed it.
 */
function stateKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

const STATE_BY_KEY = new Map<string, (typeof INDIAN_STATES)[number]>(
  INDIAN_STATES.map((state) => [stateKey(state.name), state]),
)

/**
 * Resolves whatever was typed to a canonical state, or null.
 *
 * Accepts the name, a known alias, or the two-digit GST code itself — the last
 * one because saved addresses and imported data sometimes carry the code.
 */
export function resolveIndianState(
  value: string,
): { code: string; name: IndianStateName } | null {
  const raw = value.trim()
  if (!raw) return null

  const byCode = INDIAN_STATES.find((state) => state.code === raw.padStart(2, '0'))
  if (byCode) return byCode

  const key = stateKey(raw)

  const direct = STATE_BY_KEY.get(key)
  if (direct) return direct

  const aliased = STATE_ALIASES[key]
  if (aliased) return STATE_BY_KEY.get(stateKey(aliased)) ?? null

  return null
}

/** The GST state code for a typed state name, or null if it is not one. */
export function gstStateCode(value: string): string | null {
  return resolveIndianState(value)?.code ?? null
}

/**
 * An address's state field.
 *
 * Normalising *and* rejecting, rather than storing what was typed: place of
 * supply decides CGST+SGST versus IGST, and getting that wrong is a tax error
 * that is invisible until a return is filed. A state we cannot identify is
 * refused at the form, where a human can fix it in one click, instead of
 * guessing on the invoice.
 */
export const indianStateSchema = z
  .string()
  .trim()
  .min(1, 'State is required')
  .transform((value, ctx) => {
    const state = resolveIndianState(value)
    if (!state) {
      ctx.addIssue({ code: 'custom', message: 'Choose an Indian state or union territory' })
      return z.NEVER
    }
    return state.name as string
  })

/* ------------------------------------------------------------------ */
/* The seller                                                          */
/* ------------------------------------------------------------------ */

/**
 * Us, as we appear on an invoice.
 *
 * Shared rather than env-configured because none of it is secret and all of it
 * is already printed on the public policy pages — one copy means the invoice
 * and the website can never disagree about who sold you the thing.
 */
export const SELLER = {
  legalName: 'Bulls Energy',
  gstin: '05ABHFB6077A1ZR',
  /** Uttarakhand. Must agree with the first two digits of the GSTIN above. */
  stateCode: '05',
  stateName: 'Uttarakhand' as IndianStateName,
  addressLines: [
    'Janta Inter College Road, near Shree Ram Coaching',
    'Adarsh Colony, Rudrapur',
    'Udham Singh Nagar, Uttarakhand 263153',
  ],
  email: 'praveenpatel93@gmail.com',
  phone: '+91 88589 36677',
  /** Leads every invoice number, e.g. BE/26-27/0001. */
  invoicePrefix: 'BE',
} as const

/* ------------------------------------------------------------------ */
/* The maths                                                           */
/* ------------------------------------------------------------------ */

export const PAISE_PER_RUPEE = 100

/**
 * Rounds to a whole paisa, half away from zero.
 *
 * `Math.round` rounds half *up*, which is a different thing for negatives
 * (`Math.round(-0.5)` is `-0`). Tax is never negative, but round-off is, and a
 * rounding rule that behaves differently on either side of zero is the kind of
 * thing that produces a one-paisa discrepancy nobody can reproduce.
 */
function roundHalfAway(value: number): number {
  return Math.sign(value) * Math.round(Math.abs(value))
}

/** One line, as the tax calculation needs it. */
export interface TaxableLine {
  /** Unit price in whole rupees, **excluding** GST. */
  price: number
  quantity: number
  gstRate: number
}

/** What one line contributes, in paise. */
export interface LineTax {
  /** price × quantity × 100. Always exact — both inputs are integers. */
  taxableValuePaise: number
  taxPaise: number
}

/**
 * Tax on a single line, in paise.
 *
 * Rounded per line rather than once at the end, because the invoice has to
 * show a per-line and per-HSN tax figure, and those have to add up to the
 * total. Rounding the total separately would leave the printed lines summing
 * to something else.
 */
export function computeLineTax(line: TaxableLine): LineTax {
  const taxableValuePaise = line.price * line.quantity * PAISE_PER_RUPEE
  return {
    taxableValuePaise,
    taxPaise: roundHalfAway((taxableValuePaise * line.gstRate) / 100),
  }
}

/** Whether a sale is taxed within the state or across states. */
export const taxKindSchema = z.enum(['intra_state', 'inter_state'])
export type TaxKind = z.infer<typeof taxKindSchema>

/**
 * The full tax position of an order, as computed. Every figure is an integer.
 *
 * Distinct from `OrderTax` in `order.ts`, which is the subset that gets
 * *stored*: this one also carries the per-line breakdown and the charged
 * total, which the caller distributes onto the order and its items rather
 * than saving as a block.
 */
export interface ComputedOrderTax {
  /** Sum of the net lines, in whole rupees. Exact: prices and quantities are integers. */
  subtotal: number
  taxKind: TaxKind
  /** GST state code the goods are supplied to. */
  placeOfSupply: string
  /** Total GST, in paise. Equals cgst + sgst + igst. */
  taxPaise: number
  cgstPaise: number
  sgstPaise: number
  igstPaise: number
  /**
   * The adjustment to a whole rupee, in paise. Between −49 and +50 — the
   * asymmetry is real: an exact half-rupee rounds *up*, so +50 occurs and
   * −50 cannot. Printed on the invoice as "Round off" rather than quietly
   * absorbed.
   */
  roundOffPaise: number
  /** What the customer is actually charged, in whole rupees. */
  amount: number
  /** Per-line tax, in the order the lines were given. */
  lines: LineTax[]
}

/**
 * The whole tax calculation for an order, from net lines and a destination.
 *
 * Intra-state sales split the tax in half as CGST and SGST; inter-state sales
 * carry a single IGST at the full rate. The split is of the already-rounded
 * total, and the halves are taken as floor and remainder so they add back to
 * it exactly — a one-paisa asymmetry on an odd total is correct and expected,
 * two halves that do not sum to the whole is not.
 *
 * This function is the only place any of this is decided. The API calls it when
 * an order is placed and stores what it returns; the web app calls it to show
 * the customer what they are about to pay. Neither re-derives it, so the
 * estimate on the checkout page and the figure on the invoice cannot disagree.
 */
export function computeOrderTax(options: {
  lines: TaxableLine[]
  /** Destination state, as a name or a GST code. */
  placeOfSupplyState: string
}): ComputedOrderTax {
  const destination = resolveIndianState(options.placeOfSupplyState)

  /**
   * An unresolvable state falls back to IGST. It cannot happen through the
   * checkout form, which validates against `indianStateSchema` — but if it
   * ever did, charging the full rate as IGST is the recoverable mistake. The
   * opposite error splits tax to a state we never supplied to.
   */
  const placeOfSupply = destination?.code ?? '97'
  const taxKind: TaxKind =
    placeOfSupply === SELLER.stateCode ? 'intra_state' : 'inter_state'

  const lines = options.lines.map(computeLineTax)

  const subtotalPaise = lines.reduce((sum, line) => sum + line.taxableValuePaise, 0)
  const taxPaise = lines.reduce((sum, line) => sum + line.taxPaise, 0)

  const cgstPaise = taxKind === 'intra_state' ? Math.floor(taxPaise / 2) : 0
  const sgstPaise = taxKind === 'intra_state' ? taxPaise - cgstPaise : 0
  const igstPaise = taxKind === 'inter_state' ? taxPaise : 0

  const grossPaise = subtotalPaise + taxPaise
  const amount = roundHalfAway(grossPaise / PAISE_PER_RUPEE)
  const roundOffPaise = amount * PAISE_PER_RUPEE - grossPaise

  return {
    subtotal: subtotalPaise / PAISE_PER_RUPEE,
    taxKind,
    placeOfSupply,
    taxPaise,
    cgstPaise,
    sgstPaise,
    igstPaise,
    roundOffPaise,
    amount,
    lines,
  }
}

/* ------------------------------------------------------------------ */
/* Invoice numbering                                                   */
/* ------------------------------------------------------------------ */

/**
 * The Indian financial year a date falls in, as `26-27`.
 *
 * It runs 1 April to 31 March, and invoice numbers restart at 1 within it —
 * which is why this is computed from the date the invoice is *issued* and then
 * frozen onto the order, never recomputed.
 */
export function financialYearOf(date: Date): string {
  const year = date.getUTCFullYear()
  // getUTCMonth is 0-based, so 3 is April.
  const startYear = date.getUTCMonth() >= 3 ? year : year - 1
  return `${String(startYear % 100).padStart(2, '0')}-${String((startYear + 1) % 100).padStart(2, '0')}`
}

/** `BE/26-27/0001` — prefix, financial year, then the sequence within it. */
export function formatInvoiceNumber(financialYear: string, sequence: number): string {
  return `${SELLER.invoicePrefix}/${financialYear}/${String(sequence).padStart(4, '0')}`
}

/* ------------------------------------------------------------------ */
/* Display                                                             */
/* ------------------------------------------------------------------ */

/**
 * Paise → a two-decimal string, by integer arithmetic.
 *
 * Deliberately not `(paise / 100).toFixed(2)`: that routes an exact integer
 * through a float to print it, which is the one thing this whole module exists
 * to avoid.
 */
export function formatPaise(paise: number): string {
  const sign = paise < 0 ? '-' : ''
  const absolute = Math.abs(paise)
  const rupees = Math.floor(absolute / PAISE_PER_RUPEE)
  const remainder = absolute % PAISE_PER_RUPEE

  return `${sign}${rupees.toLocaleString('en-IN')}.${String(remainder).padStart(2, '0')}`
}
