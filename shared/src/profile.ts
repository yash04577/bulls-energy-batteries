import { z } from 'zod'
import { addressInputSchema } from './address'
import { nameSchema, optionalPhoneSchema } from './common'
import { userRoleSchema } from './user'

/**
 * PATCH /profile. Only these two fields are editable — email and especially
 * `role` are absent on purpose so neither can be mass-assigned
 * (CLAUDE.md section 7).
 */
export const updateProfileRequestSchema = z.object({
  name: nameSchema.optional(),
  phone: optionalPhoneSchema,
})

export type UpdateProfileRequest = z.infer<typeof updateProfileRequestSchema>

/** POST /profile/addresses */
export const createAddressRequestSchema = addressInputSchema.extend({
  isDefault: z.boolean().default(false),
})

export type CreateAddressRequest = z.infer<typeof createAddressRequestSchema>

/** PATCH /profile/addresses/:addressId */
export const updateAddressRequestSchema = createAddressRequestSchema.partial()

export type UpdateAddressRequest = z.infer<typeof updateAddressRequestSchema>

/* ------------------------------------------------------------------ */
/* Admin user listing                                                  */
/* ------------------------------------------------------------------ */

/** GET /admin/users */
export const adminUserListQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  role: userRoleSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(60).default(20),
})

export type AdminUserListQuery = z.infer<typeof adminUserListQuerySchema>
