import { Schema, model, type Model, type Types } from 'mongoose'

/**
 * A signup waiting on its emailed one-time code.
 *
 * Nothing here is a `User` yet. The account is created by
 * `POST /auth/verify-email` and not a moment earlier, which is what makes an
 * unverified address impossible: there is no half-made user to clean up, no
 * `emailVerified` flag for every other route to remember to check, and no
 * backfill for the accounts that existed before verification did.
 *
 * The password arrives already bcrypt-hashed — this collection never holds a
 * plaintext password, even for the ten minutes it lives.
 */
export interface PendingSignupDoc {
  _id: Types.ObjectId
  email: string
  name: string
  passwordHash: string
  phone?: string
  /** bcrypt, not sha256 — see the note below. */
  codeHash: string
  expiresAt: Date
  /** Wrong codes submitted so far. At `MAX_OTP_ATTEMPTS` the document is spent. */
  attempts: number
  /** When the current code was emailed, which is what the resend cooldown measures from. */
  lastSentAt: Date
  resendCount: number
  createdAt: Date
  updatedAt: Date
}

export const OTP_TTL_MS = 10 * 60 * 1000
/** Wrong guesses allowed before the pending signup is destroyed and must be restarted. */
export const MAX_OTP_ATTEMPTS = 5
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000
/** Resends allowed per pending signup, so one address cannot be used to pump out mail. */
export const MAX_OTP_RESENDS = 5

const pendingSignupSchema = new Schema<PendingSignupDoc>(
  {
    /**
     * Unique, so one address has at most one pending signup. Submitting the
     * form again replaces the old document rather than piling up a second
     * code that would also still work.
     */
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    passwordHash: { type: String, required: true, select: false },
    phone: { type: String, trim: true },
    /**
     * A six-digit code is one of a million values, so a fast hash of it is
     * effectively plaintext to anyone holding a database dump — a `ResetToken`
     * gets away with sha256 only because its token carries 256 bits of
     * entropy. bcrypt costs ~100ms per check, which is irrelevant here
     * (at most `MAX_OTP_ATTEMPTS` checks per signup) and is the whole point.
     */
    codeHash: { type: String, required: true, select: false },
    expiresAt: { type: Date, required: true },
    attempts: { type: Number, required: true, default: 0 },
    lastSentAt: { type: Date, required: true },
    resendCount: { type: Number, required: true, default: 0 },
  },
  { timestamps: true },
)

/**
 * Mongo sweeps these an hour after the code expires. The delay buys the
 * difference between "that code has expired" and "start again" — the first is
 * a far more useful thing to tell someone who took too long over their inbox.
 */
pendingSignupSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 60 * 60 })

export const PendingSignupModel: Model<PendingSignupDoc> = model<PendingSignupDoc>(
  'PendingSignup',
  pendingSignupSchema,
)
