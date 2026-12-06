import PDFDocument from 'pdfkit'
import { SELLER, formatPaise, resolveIndianState, type TaxKind } from '@store/shared'
import type { OrderDoc } from '../models/order'

/**
 * Renders a GST tax invoice as a PDF.
 *
 * Everything printed here is read from the order's own snapshot — prices,
 * rates, HSN codes, the tax split, the invoice number. Nothing is recomputed,
 * because an invoice downloaded a year from now must say exactly what it said
 * the day it was issued, whatever has changed about the products since.
 *
 * ## Why there is no rupee symbol
 *
 * PDFKit's built-in fonts are encoded in WinAnsi, which has no code point for
 * `₹` (U+20B9, added to Unicode in 2010). Printing it would silently emit a
 * wrong glyph. Embedding a font that has it would mean committing a ~500 KB
 * binary for one character, so every amount is labelled `INR` or `Rs.`
 * instead — unambiguous, and legible in every PDF reader.
 */

/* ------------------------------------------------------------------ */
/* Page geometry                                                       */
/* ------------------------------------------------------------------ */

const MARGIN = 40
/** A4 is 595.28pt wide; this is what is left between the margins. */
const CONTENT_WIDTH = 595.28 - MARGIN * 2
/** Start a new page rather than run a row off the bottom. */
const PAGE_BREAK_Y = 730

const FONT = 'Helvetica'
const FONT_BOLD = 'Helvetica-Bold'

const INK = '#111111'
const MUTED = '#666666'
const RULE = '#cccccc'
const BAND = '#f2f2f2'

/** The item table's columns, in order. Widths add up to `CONTENT_WIDTH`. */
const COLUMNS = [
  { key: 'index', label: '#', width: 22, align: 'left' },
  { key: 'description', label: 'Description', width: 141, align: 'left' },
  { key: 'hsn', label: 'HSN', width: 58, align: 'left' },
  { key: 'qty', label: 'Qty', width: 28, align: 'right' },
  { key: 'rate', label: 'Rate', width: 52, align: 'right' },
  { key: 'taxable', label: 'Taxable', width: 68, align: 'right' },
  { key: 'gst', label: 'GST', width: 78, align: 'right' },
  { key: 'total', label: 'Total', width: 68, align: 'right' },
] as const

/* ------------------------------------------------------------------ */
/* Amount in words                                                     */
/* ------------------------------------------------------------------ */

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen',
]
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

function underThousand(value: number): string {
  if (value < 20) return ONES[value] ?? ''
  if (value < 100) {
    const rest = value % 10
    return `${TENS[Math.floor(value / 10)]}${rest ? ` ${ONES[rest]}` : ''}`
  }
  const rest = value % 100
  return `${ONES[Math.floor(value / 100)]} Hundred${rest ? ` ${underThousand(rest)}` : ''}`
}

/**
 * A whole rupee amount in words, grouped the Indian way: crore, lakh,
 * thousand, hundred. Printed on the invoice because it is conventional and
 * because it makes a tampered figure obvious.
 */
export function amountInWords(rupees: number): string {
  if (rupees === 0) return 'Zero Rupees Only'

  const groups: Array<[number, string]> = [
    [10_000_000, 'Crore'],
    [100_000, 'Lakh'],
    [1_000, 'Thousand'],
  ]

  let remaining = rupees
  const parts: string[] = []

  for (const [size, name] of groups) {
    const count = Math.floor(remaining / size)
    if (count > 0) {
      parts.push(`${underThousand(count)} ${name}`)
      remaining %= size
    }
  }

  if (remaining > 0) parts.push(underThousand(remaining))

  return `${parts.join(' ')} Rupees Only`
}

/* ------------------------------------------------------------------ */
/* Small drawing helpers                                               */
/* ------------------------------------------------------------------ */

type Doc = InstanceType<typeof PDFDocument>

function rule(doc: Doc, y: number, colour = RULE): void {
  doc.save().strokeColor(colour).lineWidth(0.5)
    .moveTo(MARGIN, y).lineTo(MARGIN + CONTENT_WIDTH, y).stroke().restore()
}

function label(doc: Doc, text: string, x: number, y: number): void {
  doc.font(FONT).fontSize(7).fillColor(MUTED).text(text.toUpperCase(), x, y, { characterSpacing: 0.6 })
}

/** The right-hand totals column: a caption and a figure on one line. */
function totalRow(
  doc: Doc,
  caption: string,
  value: string,
  y: number,
  options: { bold?: boolean } = {},
): void {
  const width = 240
  const x = MARGIN + CONTENT_WIDTH - width

  doc.font(options.bold ? FONT_BOLD : FONT)
    .fontSize(options.bold ? 11 : 9)
    .fillColor(INK)
    .text(caption, x, y, { width: width - 90, align: 'left' })
    .text(value, x + width - 90, y, { width: 90, align: 'right' })
}

/* ------------------------------------------------------------------ */
/* The invoice                                                         */
/* ------------------------------------------------------------------ */

/** The customer, as they should appear on the invoice. */
export interface InvoiceCustomer {
  name: string
  email: string
}

/**
 * Builds the PDF and resolves with its bytes.
 *
 * Buffered rather than streamed straight to the response: a PDF built in
 * pieces that fails halfway would otherwise go out as a 200 with a truncated
 * body, and the browser would save a corrupt file. Invoices are a page or two,
 * so holding one in memory costs nothing.
 */
export function renderInvoicePdf(order: OrderDoc, customer: InvoiceCustomer): Promise<Buffer> {
  const doc = new PDFDocument({
    size: 'A4',
    margin: MARGIN,
    info: {
      Title: `Tax Invoice ${order.invoiceNumber ?? ''}`.trim(),
      Author: SELLER.legalName,
      Subject: `Tax invoice for order ${order._id.toString()}`,
    },
  })

  const chunks: Buffer[] = []
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (chunk: Buffer) => chunks.push(chunk))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
  })

  drawInvoice(doc, order, customer)
  doc.end()

  return done
}

function drawInvoice(doc: Doc, order: OrderDoc, customer: InvoiceCustomer): void {
  drawHeader(doc, order)
  drawParties(doc, order, customer)
  const afterItems = drawItems(doc, order)
  const afterTotals = drawTotals(doc, order, afterItems)
  drawHsnSummary(doc, order, afterTotals)
  drawFooter(doc)
}

function drawHeader(doc: Doc, order: OrderDoc): void {
  doc.font(FONT_BOLD).fontSize(16).fillColor(INK)
    .text('TAX INVOICE', MARGIN, MARGIN, { width: CONTENT_WIDTH, align: 'center' })

  let y = MARGIN + 30

  // Seller, left.
  doc.font(FONT_BOLD).fontSize(11).fillColor(INK).text(SELLER.legalName, MARGIN, y)
  doc.font(FONT).fontSize(8.5).fillColor(MUTED)
  for (const line of SELLER.addressLines) {
    y = doc.y
    doc.text(line, MARGIN, y, { width: 280 })
  }
  doc.text(`GSTIN: ${SELLER.gstin}`, MARGIN, doc.y + 2, { width: 280 })
  doc.text(`State: ${SELLER.stateName} (${SELLER.stateCode})`, MARGIN, doc.y, { width: 280 })
  doc.text(`${SELLER.email}  ·  ${SELLER.phone}`, MARGIN, doc.y, { width: 280 })

  const sellerBottom = doc.y

  // Invoice identity, right. Laid out as a small two-column grid.
  const metaX = MARGIN + CONTENT_WIDTH - 230
  let metaY = MARGIN + 30

  const meta: Array<[string, string]> = [
    ['Invoice No.', order.invoiceNumber ?? '—'],
    ['Invoice Date', order.invoiceDate ? formatInvoiceDate(order.invoiceDate) : '—'],
    ['Order Ref.', order._id.toString()],
    ['Order Date', formatInvoiceDate(order.createdAt)],
  ]
  if (order.razorpayPaymentId) meta.push(['Payment Ref.', order.razorpayPaymentId])

  for (const [key, value] of meta) {
    doc.font(FONT).fontSize(8).fillColor(MUTED).text(key, metaX, metaY, { width: 80 })
    doc.font(FONT_BOLD).fontSize(8.5).fillColor(INK)
      .text(value, metaX + 82, metaY, { width: 148, align: 'right' })
    metaY = Math.max(doc.y, metaY + 13)
  }

  const y2 = Math.max(sellerBottom, metaY) + 10
  rule(doc, y2)
  doc.y = y2 + 10
}

function drawParties(doc: Doc, order: OrderDoc, customer: InvoiceCustomer): void {
  const top = doc.y
  const columnWidth = CONTENT_WIDTH / 2 - 10

  const address = order.address
  const state = resolveIndianState(address.state)

  const block = [
    address.fullName,
    address.line1,
    ...(address.line2 ? [address.line2] : []),
    `${address.city}, ${address.state} ${address.pincode}`,
    address.country,
    `Phone: ${address.phone}`,
  ]

  label(doc, 'Billed & shipped to', MARGIN, top)
  doc.font(FONT_BOLD).fontSize(9.5).fillColor(INK).text(customer.name, MARGIN, top + 12, { width: columnWidth })
  doc.font(FONT).fontSize(8.5).fillColor(MUTED)
  for (const line of block.slice(1)) doc.text(line, MARGIN, doc.y, { width: columnWidth })
  doc.text(customer.email, MARGIN, doc.y, { width: columnWidth })

  const leftBottom = doc.y

  // Place of supply decides the tax split, so it is stated plainly rather than
  // left to be inferred from the address.
  const rightX = MARGIN + CONTENT_WIDTH / 2 + 10
  label(doc, 'Place of supply', rightX, top)
  doc.font(FONT_BOLD).fontSize(9.5).fillColor(INK)
    .text(
      state ? `${state.name} (${state.code})` : address.state,
      rightX,
      top + 12,
      { width: columnWidth },
    )
  doc.font(FONT).fontSize(8.5).fillColor(MUTED)
    .text(
      order.tax?.taxKind === 'intra_state'
        ? 'Intra-state supply — CGST and SGST apply.'
        : 'Inter-state supply — IGST applies.',
      rightX,
      doc.y + 2,
      { width: columnWidth },
    )
  doc.text('Reverse charge: No', rightX, doc.y + 2, { width: columnWidth })

  const y = Math.max(leftBottom, doc.y) + 14
  doc.y = y
}

function drawTableHeader(doc: Doc, y: number): number {
  const height = 18

  doc.save().fillColor(BAND).rect(MARGIN, y, CONTENT_WIDTH, height).fill().restore()

  let x = MARGIN
  doc.font(FONT_BOLD).fontSize(8).fillColor(INK)
  for (const column of COLUMNS) {
    doc.text(column.label, x + 4, y + 5.5, { width: column.width - 8, align: column.align })
    x += column.width
  }

  return y + height
}

function drawItems(doc: Doc, order: OrderDoc): number {
  let y = drawTableHeader(doc, doc.y)

  order.items.forEach((item, index) => {
    const taxableValuePaise = item.price * item.quantity * 100
    const lineTotalPaise = taxableValuePaise + item.taxPaise

    const cells: Record<string, string> = {
      index: String(index + 1),
      description: item.name,
      hsn: item.hsnCode,
      qty: String(item.quantity),
      rate: formatPaise(item.price * 100),
      taxable: formatPaise(taxableValuePaise),
      gst: `${item.gstRate}%  ${formatPaise(item.taxPaise)}`,
      total: formatPaise(lineTotalPaise),
    }

    // Long product names wrap, so the row's height is whatever the description
    // needs — measured before anything is drawn, so the rule beneath lands in
    // the right place.
    const descriptionColumn = COLUMNS[1]!
    const textHeight = doc.font(FONT).fontSize(8.5)
      .heightOfString(cells.description!, { width: descriptionColumn.width - 8 })
    const rowHeight = Math.max(textHeight, 11) + 9

    if (y + rowHeight > PAGE_BREAK_Y) {
      doc.addPage()
      y = drawTableHeader(doc, MARGIN)
    }

    let x = MARGIN
    doc.font(FONT).fontSize(8.5).fillColor(INK)
    for (const column of COLUMNS) {
      doc.text(cells[column.key] ?? '', x + 4, y + 5, {
        width: column.width - 8,
        align: column.align,
      })
      x += column.width
    }

    y += rowHeight
    rule(doc, y, '#e8e8e8')
  })

  return y
}

function drawTotals(doc: Doc, order: OrderDoc, afterItems: number): number {
  const tax = order.tax

  let y = afterItems + 10

  if (y + 120 > PAGE_BREAK_Y) {
    doc.addPage()
    y = MARGIN
  }

  if (!tax) {
    // Only reachable for an order placed before GST invoicing existed and not
    // backfilled. Printing the charged total alone is honest; inventing a tax
    // split for it would not be.
    totalRow(doc, 'Total', `INR ${formatPaise(order.amount * 100)}`, y, { bold: true })
    return y + 24
  }

  const rows: Array<[string, string]> = [
    ['Taxable value', formatPaise(tax.subtotal * 100)],
  ]

  const rate = gstRateLabel(order, tax.taxKind)

  if (tax.taxKind === 'intra_state') {
    rows.push([`CGST${rate.half}`, formatPaise(tax.cgstPaise)])
    rows.push([`SGST${rate.half}`, formatPaise(tax.sgstPaise)])
  } else {
    rows.push([`IGST${rate.full}`, formatPaise(tax.igstPaise)])
  }

  // Always shown, even at zero: a totals block that only sometimes balances is
  // harder to read than one that always does.
  rows.push(['Round off', formatPaise(tax.roundOffPaise)])

  for (const [caption, value] of rows) {
    totalRow(doc, caption, value, y)
    y += 14
  }

  rule(doc, y + 2)
  y += 8
  totalRow(doc, 'Total (INR)', formatPaise(order.amount * 100), y, { bold: true })
  y += 22

  doc.font(FONT).fontSize(8).fillColor(MUTED)
    .text('Amount in words', MARGIN, y, { width: 260 })
  doc.font(FONT_BOLD).fontSize(8.5).fillColor(INK)
    .text(amountInWords(order.amount), MARGIN, y + 11, { width: 260 })

  return Math.max(y + 34, doc.y + 10)
}

/**
 * How to caption the tax rows.
 *
 * An order whose lines all share one rate says so — "CGST 9%" is more useful
 * than a bare "CGST". A mixed-rate order cannot, so it says nothing and lets
 * the per-HSN summary below carry the detail.
 */
function gstRateLabel(order: OrderDoc, _taxKind: TaxKind): { half: string; full: string } {
  const rates = new Set(order.items.map((item) => item.gstRate))
  if (rates.size !== 1) return { half: '', full: '' }

  const rate = [...rates][0]!
  const half = rate / 2
  // Half of an odd slab (5%) is 2.5%, so this prints a decimal only when there
  // is one.
  const halfLabel = Number.isInteger(half) ? String(half) : half.toFixed(1)

  return { half: ` @ ${halfLabel}%`, full: ` @ ${rate}%` }
}

/**
 * The HSN-wise summary.
 *
 * Required on a GST invoice, and the thing an accountant actually reads: it is
 * what gets transcribed into a GSTR-1 return.
 */
function drawHsnSummary(doc: Doc, order: OrderDoc, top: number): void {
  const tax = order.tax
  if (!tax) return

  let y = top + 6

  if (y + 70 > PAGE_BREAK_Y) {
    doc.addPage()
    y = MARGIN
  }

  const groups = new Map<string, { hsn: string; rate: number; taxablePaise: number; taxPaise: number }>()

  for (const item of order.items) {
    // Keyed by HSN *and* rate: the same heading taxed at two rates is two rows
    // on a return, not one.
    const key = `${item.hsnCode}:${item.gstRate}`
    const group = groups.get(key) ?? {
      hsn: item.hsnCode,
      rate: item.gstRate,
      taxablePaise: 0,
      taxPaise: 0,
    }
    group.taxablePaise += item.price * item.quantity * 100
    group.taxPaise += item.taxPaise
    groups.set(key, group)
  }

  label(doc, 'HSN summary', MARGIN, y)
  y += 12

  const columns = [
    { label: 'HSN', width: 110, align: 'left' as const },
    { label: 'Taxable value', width: 110, align: 'right' as const },
    { label: 'Rate', width: 60, align: 'right' as const },
    { label: tax.taxKind === 'intra_state' ? 'CGST' : 'IGST', width: 90, align: 'right' as const },
    { label: tax.taxKind === 'intra_state' ? 'SGST' : '', width: 90, align: 'right' as const },
  ]

  doc.save().fillColor(BAND).rect(MARGIN, y, CONTENT_WIDTH, 16).fill().restore()
  let x = MARGIN
  doc.font(FONT_BOLD).fontSize(8).fillColor(INK)
  for (const column of columns) {
    doc.text(column.label, x + 4, y + 4.5, { width: column.width - 8, align: column.align })
    x += column.width
  }
  y += 16

  for (const group of groups.values()) {
    const cgst = Math.floor(group.taxPaise / 2)
    const cells =
      tax.taxKind === 'intra_state'
        ? [
            group.hsn,
            formatPaise(group.taxablePaise),
            `${group.rate}%`,
            formatPaise(cgst),
            formatPaise(group.taxPaise - cgst),
          ]
        : [group.hsn, formatPaise(group.taxablePaise), `${group.rate}%`, formatPaise(group.taxPaise), '']

    x = MARGIN
    doc.font(FONT).fontSize(8.5).fillColor(INK)
    columns.forEach((column, index) => {
      doc.text(cells[index] ?? '', x + 4, y + 4, { width: column.width - 8, align: column.align })
      x += column.width
    })
    y += 16
    rule(doc, y, '#e8e8e8')
  }

  doc.y = y + 10
}

function drawFooter(doc: Doc): void {
  let y = Math.max(doc.y + 10, 690)

  if (y + 70 > 800) {
    doc.addPage()
    y = MARGIN
  }

  rule(doc, y)
  y += 10

  doc.font(FONT_BOLD).fontSize(8).fillColor(INK).text('Declaration', MARGIN, y, { width: 300 })
  doc.font(FONT).fontSize(7.5).fillColor(MUTED).text(
    'We declare that this invoice shows the actual price of the goods described and that all ' +
      'particulars are true and correct.',
    MARGIN,
    y + 11,
    { width: 300 },
  )

  doc.font(FONT).fontSize(8).fillColor(MUTED)
    .text(`For ${SELLER.legalName}`, MARGIN + CONTENT_WIDTH - 180, y, { width: 180, align: 'right' })
    .text('Authorised signatory', MARGIN + CONTENT_WIDTH - 180, y + 36, { width: 180, align: 'right' })

  doc.font(FONT).fontSize(7).fillColor(MUTED).text(
    'This is a computer-generated invoice and is valid without a signature. ' +
      'Delivery is arranged separately and is not charged on this invoice.',
    MARGIN,
    y + 54,
    { width: CONTENT_WIDTH, align: 'center' },
  )
}

/** `06 Dec 2026` — unambiguous, unlike any all-numeric ordering. */
function formatInvoiceDate(date: Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(date)
}
