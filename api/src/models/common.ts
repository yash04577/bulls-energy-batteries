import type { AddressSnapshot } from '@store/shared'

/**
 * Field definitions shared by more than one model.
 *
 * The models are deliberately plain: no virtuals, no `toJSON` transforms. Every
 * document that leaves the API goes through an explicit `toApi*` mapper in its
 * model file, which is the one place a field can be added to a response — so a
 * secret cannot leak by being added to a schema (CLAUDE.md section 7).
 */

/**
 * Money is always an integer number of paise (CLAUDE.md section 5). The
 * integer check is here because a float that reaches the database is a bug
 * that only shows up much later, as a rounding error on an invoice.
 */
export const paiseField = {
  type: Number,
  required: true,
  min: 0,
  validate: {
    validator: Number.isInteger,
    message: '{PATH} must be a whole number of paise',
  },
}

/** The address fields a user types. Reused by the saved address and the order snapshot. */
export interface AddressFields {
  label?: string
  fullName: string
  phone: string
  line1: string
  line2?: string
  city: string
  state: string
  pincode: string
  country: string
}

export const addressFields = {
  label: { type: String, trim: true, maxlength: 40 },
  fullName: { type: String, required: true, trim: true, maxlength: 100 },
  phone: { type: String, required: true, trim: true },
  line1: { type: String, required: true, trim: true, maxlength: 200 },
  line2: { type: String, trim: true, maxlength: 200 },
  city: { type: String, required: true, trim: true, maxlength: 80 },
  state: { type: String, required: true, trim: true, maxlength: 80 },
  pincode: { type: String, required: true, trim: true },
  country: { type: String, required: true, trim: true, maxlength: 80, default: 'India' },
}

/** The address as the API returns it on an order: no id, because it is a snapshot. */
export function toApiAddressSnapshot(doc: AddressFields): AddressSnapshot {
  return {
    ...(doc.label ? { label: doc.label } : {}),
    fullName: doc.fullName,
    phone: doc.phone,
    line1: doc.line1,
    ...(doc.line2 ? { line2: doc.line2 } : {}),
    city: doc.city,
    state: doc.state,
    pincode: doc.pincode,
    country: doc.country,
  }
}
