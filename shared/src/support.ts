import { z } from 'zod'
import { emailSchema, idSchema, isoDateSchema, nameSchema } from './common'

/** POST /support — the public contact form. Rate limited. */
export const supportMessageRequestSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  subject: z.string().trim().min(3, 'Subject is too short').max(140),
  message: z.string().trim().min(10, 'Please give us a little more detail').max(2000),
})

export type SupportMessageRequest = z.infer<typeof supportMessageRequestSchema>

export const supportMessageSchema = supportMessageRequestSchema.extend({
  id: idSchema,
  /** Set when the sender was signed in. */
  userId: idSchema.optional(),
  createdAt: isoDateSchema,
})

export type SupportMessage = z.infer<typeof supportMessageSchema>
