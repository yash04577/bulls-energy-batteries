import { Router } from 'express'
import { z } from 'zod'
import {
  createAddressRequestSchema,
  idSchema,
  updateAddressRequestSchema,
  updateProfileRequestSchema,
} from '@store/shared'
import {
  createAddress,
  deleteAddress,
  updateAddress,
  updateProfile,
} from '../controllers/profile-controller'
import { requireAuth } from '../middleware/require-auth'
import { validate } from '../middleware/validate'
import { asyncHandler } from '../utils/async-handler'

/** Routes 7–10 in shared/API.md. */
export const profileRouter: Router = Router()

const addressIdParamsSchema = z.object({ addressId: idSchema })

profileRouter.use('/profile', requireAuth)

profileRouter.patch(
  '/profile',
  validate({ body: updateProfileRequestSchema }),
  asyncHandler(updateProfile),
)

profileRouter.post(
  '/profile/addresses',
  validate({ body: createAddressRequestSchema }),
  asyncHandler(createAddress),
)

profileRouter.patch(
  '/profile/addresses/:addressId',
  validate({ params: addressIdParamsSchema, body: updateAddressRequestSchema }),
  asyncHandler(updateAddress),
)

profileRouter.delete(
  '/profile/addresses/:addressId',
  validate({ params: addressIdParamsSchema }),
  asyncHandler(deleteAddress),
)
