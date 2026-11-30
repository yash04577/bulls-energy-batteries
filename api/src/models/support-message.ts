import { Schema, model, type Model, type Types } from 'mongoose'
import type { SupportMessage } from '@store/shared'

export interface SupportMessageDoc {
  _id: Types.ObjectId
  name: string
  email: string
  subject: string
  message: string
  /** Set when the sender was signed in. The form is public, so it is optional. */
  user?: Types.ObjectId
  createdAt: Date
  updatedAt: Date
}

const supportMessageSchema = new Schema<SupportMessageDoc>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, lowercase: true, trim: true },
    subject: { type: String, required: true, trim: true, maxlength: 140 },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    user: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
)

/** Newest first, which is the only way anyone reads this collection. */
supportMessageSchema.index({ createdAt: -1 })

export const SupportMessageModel: Model<SupportMessageDoc> = model<SupportMessageDoc>(
  'SupportMessage',
  supportMessageSchema,
)

export function toApiSupportMessage(doc: SupportMessageDoc): SupportMessage {
  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    subject: doc.subject,
    message: doc.message,
    ...(doc.user ? { userId: doc.user.toString() } : {}),
    createdAt: doc.createdAt.toISOString(),
  }
}
