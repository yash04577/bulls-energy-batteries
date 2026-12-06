import { describe, expect, it } from 'vitest'
import {
  computeOrderTax,
  financialYearOf,
  formatInvoiceNumber,
  formatPaise,
  gstStateCode,
  resolveIndianState,
} from '@store/shared'

/**
 * The tax maths in `@store/shared`, tested as pure functions. It lives here
 * because the API package is the one that has a test runner.
 *
 * The property that matters most is the last one: whatever the rates, the
 * quantities or the destination, the parts must add up to the rupee figure the
 * customer is charged. Everything else is a special case of getting that right.
 */

describe('resolveIndianState', () => {
  it('matches the canonical name', () => {
    expect(resolveIndianState('Karnataka')).toMatchObject({ code: '29', name: 'Karnataka' })
  })

  it('ignores case, spacing and ampersands', () => {
    expect(gstStateCode('  JAMMU & KASHMIR ')).toBe('01')
    expect(gstStateCode('jammu and kashmir')).toBe('01')
  })

  it('accepts former names that are still in daily use', () => {
    expect(gstStateCode('Orissa')).toBe('21')
    expect(gstStateCode('Uttaranchal')).toBe('05')
    expect(gstStateCode('Pondicherry')).toBe('34')
  })

  it('accepts the GST code itself', () => {
    expect(resolveIndianState('05')).toMatchObject({ name: 'Uttarakhand' })
    expect(resolveIndianState('5')).toMatchObject({ name: 'Uttarakhand' })
  })

  it('refuses anything it cannot identify', () => {
    expect(resolveIndianState('Wessex')).toBeNull()
    expect(resolveIndianState('')).toBeNull()
  })
})

describe('computeOrderTax', () => {
  it('adds GST on top of the net price and rounds the total to a whole rupee', () => {
    const tax = computeOrderTax({
      lines: [{ price: 499, quantity: 1, gstRate: 18 }],
      placeOfSupplyState: 'Karnataka',
    })

    // 499.00 + 89.82 = 588.82, charged as 589.
    expect(tax.subtotal).toBe(499)
    expect(tax.taxPaise).toBe(8982)
    expect(tax.amount).toBe(589)
    expect(tax.roundOffPaise).toBe(18)
  })

  it('splits intra-state tax into equal CGST and SGST halves', () => {
    const tax = computeOrderTax({
      lines: [{ price: 1000, quantity: 1, gstRate: 18 }],
      placeOfSupplyState: 'Uttarakhand',
    })

    expect(tax.taxKind).toBe('intra_state')
    expect(tax.cgstPaise).toBe(9000)
    expect(tax.sgstPaise).toBe(9000)
    expect(tax.igstPaise).toBe(0)
  })

  it('charges inter-state supplies a single IGST', () => {
    const tax = computeOrderTax({
      lines: [{ price: 1000, quantity: 1, gstRate: 18 }],
      placeOfSupplyState: 'Kerala',
    })

    expect(tax.taxKind).toBe('inter_state')
    expect(tax.igstPaise).toBe(18_000)
    expect(tax.cgstPaise).toBe(0)
    expect(tax.sgstPaise).toBe(0)
  })

  it('keeps the CGST and SGST halves summing to the whole on an odd total', () => {
    // 3% of nothing is a round number; 5% of ₹333 is 1665 paise, which is odd.
    const tax = computeOrderTax({
      lines: [{ price: 333, quantity: 1, gstRate: 5 }],
      placeOfSupplyState: 'Uttarakhand',
    })

    expect(tax.taxPaise).toBe(1665)
    expect(tax.cgstPaise + tax.sgstPaise).toBe(tax.taxPaise)
    // One paisa of asymmetry is correct; a pair that does not add up is not.
    expect(Math.abs(tax.cgstPaise - tax.sgstPaise)).toBe(1)
  })

  it('taxes each line at its own rate', () => {
    const tax = computeOrderTax({
      lines: [
        { price: 1000, quantity: 2, gstRate: 18 },
        { price: 500, quantity: 1, gstRate: 5 },
      ],
      placeOfSupplyState: 'Karnataka',
    })

    expect(tax.lines[0]?.taxPaise).toBe(36_000)
    expect(tax.lines[1]?.taxPaise).toBe(2500)
    expect(tax.taxPaise).toBe(38_500)
    expect(tax.subtotal).toBe(2500)
    expect(tax.amount).toBe(2885)
  })

  it('charges no tax at a zero rate', () => {
    const tax = computeOrderTax({
      lines: [{ price: 700, quantity: 1, gstRate: 0 }],
      placeOfSupplyState: 'Karnataka',
    })

    expect(tax.taxPaise).toBe(0)
    expect(tax.amount).toBe(700)
    expect(tax.roundOffPaise).toBe(0)
  })

  it('falls back to IGST for a state it cannot identify', () => {
    // Unreachable through the checkout form, which validates the state — but
    // the full rate as IGST is the recoverable error if it ever happened.
    const tax = computeOrderTax({
      lines: [{ price: 100, quantity: 1, gstRate: 18 }],
      placeOfSupplyState: 'Nowhere',
    })

    expect(tax.taxKind).toBe('inter_state')
    expect(tax.placeOfSupply).toBe('97')
    expect(tax.igstPaise).toBe(1800)
  })

  it('always balances: subtotal + tax + round-off is exactly the charged total', () => {
    const rates = [0, 5, 12, 18, 28]

    for (let price = 1; price <= 400; price += 7) {
      for (const rate of rates) {
        for (const quantity of [1, 3, 7]) {
          for (const state of ['Uttarakhand', 'Karnataka']) {
            const tax = computeOrderTax({
              lines: [{ price, quantity, gstRate: rate }],
              placeOfSupplyState: state,
            })

            expect(tax.subtotal * 100 + tax.taxPaise + tax.roundOffPaise).toBe(tax.amount * 100)
            expect(tax.cgstPaise + tax.sgstPaise + tax.igstPaise).toBe(tax.taxPaise)
            expect(Number.isInteger(tax.amount)).toBe(true)
            // Asymmetric on purpose: an exact half-rupee rounds up.
            expect(tax.roundOffPaise).toBeGreaterThanOrEqual(-49)
            expect(tax.roundOffPaise).toBeLessThanOrEqual(50)
          }
        }
      }
    }
  })
})

describe('financialYearOf', () => {
  it('runs April to March', () => {
    expect(financialYearOf(new Date('2026-04-01T00:00:00Z'))).toBe('26-27')
    expect(financialYearOf(new Date('2027-03-31T23:59:59Z'))).toBe('26-27')
    expect(financialYearOf(new Date('2026-03-31T23:59:59Z'))).toBe('25-26')
  })
})

describe('formatInvoiceNumber', () => {
  it('pads the sequence to four digits', () => {
    expect(formatInvoiceNumber('26-27', 1)).toBe('BE/26-27/0001')
    expect(formatInvoiceNumber('26-27', 1234)).toBe('BE/26-27/1234')
  })

  it('does not truncate past four digits', () => {
    expect(formatInvoiceNumber('26-27', 12_345)).toBe('BE/26-27/12345')
  })
})

describe('formatPaise', () => {
  it('always shows two decimals', () => {
    expect(formatPaise(8982)).toBe('89.82')
    expect(formatPaise(100)).toBe('1.00')
    expect(formatPaise(5)).toBe('0.05')
  })

  it('groups the Indian way', () => {
    expect(formatPaise(1_23_45_678)).toBe('1,23,456.78')
  })

  it('keeps the sign on a negative round-off', () => {
    expect(formatPaise(-46)).toBe('-0.46')
  })
})
