import { Schema, model, type Model, type Types } from 'mongoose'
import { userRoleSchema, type Address, type User, type UserRole } from '@store/shared'
import { addressFields, toApiAddressSnapshot, type AddressFields } from './common'

/** A saved address on the profile. Unlike an order's snapshot it has an id. */
export interface AddressDoc extends AddressFields {
  _id: Types.ObjectId
  isDefault: boolean
}

export interface UserDoc {
  _id: Types.ObjectId
  name: string
  email: string
  passwordHash: string
  role: UserRole
  phone?: string
  addresses: Types.DocumentArray<AddressDoc>
  createdAt: Date
  updatedAt: Date
}

const addressSubSchema = new Schema<AddressDoc>(
  {
    ...addressFields,
    isDefault: { type: Boolean, default: false },
  },
  { _id: true },
)

const userSchema = new Schema<UserDoc>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    // `unique` is what creates the index required by CLAUDE.md section 8.
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    /**
     * Never selected unless a query asks for it with `.select('+passwordHash')`
     * — which only the password-checking paths do. Belt and braces with
     * `toApiUser`, so a careless `res.json(user)` cannot leak the hash.
     */
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      required: true,
      enum: [...userRoleSchema.options],
      default: 'user',
    },
    phone: { type: String, trim: true },
    addresses: { type: [addressSubSchema], default: [] },
  },
  { timestamps: true },
)

export const UserModel: Model<UserDoc> = model<UserDoc>('User', userSchema)

export function toApiAddress(doc: AddressDoc): Address {
  return {
    ...toApiAddressSnapshot(doc),
    id: doc._id.toString(),
    isDefault: doc.isDefault,
  }
}

/** The only way a user is serialised. Note there is no `passwordHash` here. */
export function toApiUser(doc: UserDoc): User {
  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    role: doc.role,
    ...(doc.phone ? { phone: doc.phone } : {}),
    addresses: (doc.addresses ?? []).map(toApiAddress),
    createdAt: doc.createdAt.toISOString(),
  }
}
