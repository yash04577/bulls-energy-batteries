import type { ComputedOrderTax, OrderTax } from '@store/shared'
import { Separator } from '@/components/ui/separator'
import { formatPaise, formatPrice } from '@/lib/format'

/**
 * The money breakdown: net value, GST, round-off, total.
 *
 * Shared by the cart, the checkout summary and the order detail so all three
 * explain the same number the same way. Prices exclude GST, so a total that
 * appeared from nowhere would be the single most alarming thing on the page —
 * this is what stops it being a surprise at the card screen.
 *
 * `tax` is optional: orders placed before GST invoicing existed have none, and
 * for those only the total is shown rather than a breakdown invented on the
 * spot.
 */
export function OrderTotals({
  tax,
  amount,
  /** Rendered smaller, for a sidebar summary. */
  compact = false,
  /**
   * Show CGST and SGST (or IGST) separately. False on the cart page, where no
   * address has been entered yet and so the place of supply — and therefore
   * which of the two applies — is not yet known. The total is the same either
   * way.
   */
  splitTax = true,
  /** Overrides the first row's caption, e.g. to fold in an item count. */
  subtotalLabel = 'Subtotal (excl. GST)',
}: {
  tax?: OrderTax | ComputedOrderTax
  amount: number
  compact?: boolean
  splitTax?: boolean
  subtotalLabel?: string
}) {
  if (!tax) {
    return (
      <div className="flex items-baseline justify-between">
        <span className="font-medium">Total</span>
        <span className="text-lg font-semibold tabular-nums">{formatPrice(amount)}</span>
      </div>
    )
  }

  const rows: Array<{ label: string; value: string }> = [
    { label: subtotalLabel, value: formatPrice(tax.subtotal) },
  ]

  if (!splitTax) {
    rows.push({ label: 'GST', value: formatPaise(tax.taxPaise) })
  } else if (tax.taxKind === 'intra_state') {
    rows.push({ label: 'CGST', value: formatPaise(tax.cgstPaise) })
    rows.push({ label: 'SGST', value: formatPaise(tax.sgstPaise) })
  } else {
    rows.push({ label: 'IGST', value: formatPaise(tax.igstPaise) })
  }

  // Only shown when it is not zero: a "₹0.00" line on most orders is noise,
  // and on an invoice it is required but here it is only an explanation.
  if (tax.roundOffPaise !== 0) {
    rows.push({ label: 'Round off', value: formatPaise(tax.roundOffPaise) })
  }

  return (
    <div className={compact ? 'flex flex-col gap-1.5' : 'flex flex-col gap-2'}>
      {rows.map((row) => (
        <div key={row.label} className="text-muted-foreground flex justify-between gap-3 text-sm">
          <span>{row.label}</span>
          <span className="tabular-nums">{row.value}</span>
        </div>
      ))}

      <Separator className="my-1" />

      <div className="flex items-baseline justify-between">
        <span className="font-medium">Total</span>
        <span
          className={`font-semibold tabular-nums ${compact ? 'text-base' : 'text-lg'}`}
        >
          {formatPrice(amount)}
        </span>
      </div>

      <p className="text-muted-foreground text-xs">Inclusive of GST. No delivery charge.</p>
    </div>
  )
}
