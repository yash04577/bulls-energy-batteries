import { Schema, model, type Model, type Types } from 'mongoose'

/**
 * A password reset token. Only the *hash* is stored, so a leaked database dump
 * does not hand over working reset links (CLAUDE.md section 5). Tokens expire
 * in 30 minutes and are single use — `usedAt` is what spends one.
 */
export interface ResetTokenDoc {
  _id: Types.ObjectId
  user: Types.ObjectId
  tokenHash: string
  expiresAt: Date
  usedAt?: Date
  createdAt: Date
  updatedAt: Date
}

export const RESET_TOKEN_TTL_MS = 30 * 60 * 1000

const resetTokenSchema = new Schema<ResetTokenDoc>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date },
  },
  { timestamps: true },
)

/**
 * Mongo clears these out on its own, a day after they expire. The delay is
 * deliberate: a token deleted the moment it expired would come back as
 * "invalid token" instead of "expired", which is the less useful of the two
 * messages for someone who just took too long over their email.
 */
resetTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 })

export const ResetTokenModel: Model<ResetTokenDoc> = model<ResetTokenDoc>(
  'ResetToken',
  resetTokenSchema,
)
