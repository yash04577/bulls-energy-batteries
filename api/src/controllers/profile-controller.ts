import type { Request, Response } from 'express'
import type {
  ApiSuccess,
  CreateAddressRequest,
  UpdateAddressRequest,
  UpdateProfileRequest,
  User,
} from '@store/shared'
import type { HydratedDocument } from 'mongoose'
import { currentUser } from '../middleware/require-auth'
import { validBody, validParams } from '../middleware/validate'
import { toApiUser, type AddressDoc, type UserDoc } from '../models/user'
import { notFound } from '../utils/app-error'

/**
 * Profile and saved addresses (routes 7–10).
 *
 * All four respond with the whole updated `User`, so the client replaces its
 * cached user wholesale instead of patching fields locally.
 */

export interface AddressIdParams {
  addressId: string
}

async function respondWithUser(user: HydratedDocument<UserDoc>, res: Response): Promise<void> {
  await user.save()

  const body: ApiSuccess<User> = { data: toApiUser(user) }
  res.status(200).json(body)
}

/** Exactly one address is the default, as long as the user has any. */
function applyDefault(addresses: AddressDoc[], defaultId: string | null): void {
  for (const address of addresses) {
    address.isDefault = defaultId !== null && address._id.toString() === defaultId
  }
}

/** PATCH /profile */
export async function updateProfile(req: Request, res: Response): Promise<void> {
  const body = validBody<UpdateProfileRequest>(req)
  const user = currentUser(req)

  if (body.name !== undefined) user.name = body.name
  if (body.phone !== undefined) user.phone = body.phone

  await respondWithUser(user, res)
}

/** POST /profile/addresses */
export async function createAddress(req: Request, res: Response): Promise<void> {
  const body = validBody<CreateAddressRequest>(req)
  const user = currentUser(req)

  const { isDefault, ...fields } = body

  // The first address saved is the default whether or not it was asked for —
  // otherwise checkout would have nothing preselected.
  const makeDefault = isDefault || user.addresses.length === 0

  user.addresses.push({ ...fields, isDefault: makeDefault } as AddressDoc)

  if (makeDefault) {
    const added = user.addresses[user.addresses.length - 1]
    applyDefault(user.addresses, added._id.toString())
  }

  await respondWithUser(user, res)
}

/** PATCH /profile/addresses/:addressId */
export async function updateAddress(req: Request, res: Response): Promise<void> {
  const { addressId } = validParams<AddressIdParams>(req)
  const body = validBody<UpdateAddressRequest>(req)
  const user = currentUser(req)

  const address = user.addresses.find((entry) => entry._id.toString() === addressId)
  if (!address) throw notFound('That address no longer exists.')

  const { isDefault, ...fields } = body

  // Zod leaves absent keys out rather than setting them to undefined, so this
  // updates exactly the fields the request carried.
  address.set(fields)

  if (isDefault === true) {
    applyDefault(user.addresses, addressId)
  }

  await respondWithUser(user, res)
}

/** DELETE /profile/addresses/:addressId */
export async function deleteAddress(req: Request, res: Response): Promise<void> {
  const { addressId } = validParams<AddressIdParams>(req)
  const user = currentUser(req)

  const index = user.addresses.findIndex((entry) => entry._id.toString() === addressId)
  if (index === -1) throw notFound('That address no longer exists.')

  const wasDefault = user.addresses[index].isDefault
  user.addresses.splice(index, 1)

  // Deleting the default promotes another, so the user is never left with
  // addresses but nothing preselected at checkout.
  if (wasDefault && user.addresses.length > 0) {
    applyDefault(user.addresses, user.addresses[0]._id.toString())
  }

  await respondWithUser(user, res)
}
