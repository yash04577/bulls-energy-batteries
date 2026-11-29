import { z } from 'zod'
import { addressSchema } from './address'
import { emailSchema, idSchema, isoDateSchema, nameSchema, phoneSchema } from './common'

export const userRoleSchema = z.enum(['user', 'admin'])
export type UserRole = z.infer<typeof userRoleSchema>

/**
 * The public shape of a user. This is what the API returns — it must never
 * carry passwordHash or reset tokens (CLAUDE.md section 7).
 */
export const userSchema = z.object({
  id: idSchema,
  name: nameSchema,
  email: emailSchema,
  role: userRoleSchema,
  phone: phoneSchema.optional(),
  addresses: z.array(addressSchema).default([]),
  createdAt: isoDateSchema,
})

export type User = z.infer<typeof userSchema>

/** A user row in the admin listing, with the extra computed order count. */
export const adminUserSchema = userSchema.extend({
  orderCount: z.number().int().nonnegative(),
})

export type AdminUser = z.infer<typeof adminUserSchema>
