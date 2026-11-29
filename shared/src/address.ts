import { z } from 'zod'
import { idSchema, nameSchema, phoneSchema, pincodeSchema } from './common'

/**
 * The address fields a user types. Used for the checkout form, for saved
 * addresses, and (snapshotted) on the order.
 */
export const addressInputSchema = z.object({
  /** Optional nickname for a saved address, e.g. "Home", "Office". */
  label: z.string().trim().max(40).optional(),
  fullName: nameSchema,
  phone: phoneSchema,
  line1: z.string().trim().min(1, 'Address is required').max(200),
  line2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(1, 'City is required').max(80),
  state: z.string().trim().min(1, 'State is required').max(80),
  pincode: pincodeSchema,
  country: z.string().trim().min(1).max(80).default('India'),
})

export type AddressInput = z.infer<typeof addressInputSchema>

/** A saved address on the user's profile, with its own id. */
export const addressSchema = addressInputSchema.extend({
  id: idSchema,
  isDefault: z.boolean().default(false),
})

export type Address = z.infer<typeof addressSchema>

/**
 * The address copied onto an order. It is a snapshot: editing or deleting the
 * saved address later must not change order history, so it carries no id.
 */
export const addressSnapshotSchema = addressInputSchema

export type AddressSnapshot = z.infer<typeof addressSnapshotSchema>
