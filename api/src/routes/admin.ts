import { Router } from 'express'
import { z } from 'zod'
import {
  adminOrderListQuerySchema,
  adminUserListQuerySchema,
  createProductRequestSchema,
  idSchema,
  productListQuerySchema,
  updateOrderStatusRequestSchema,
  updateProductRequestSchema,
} from '@store/shared'
import {
  createProduct,
  deleteProduct,
  getProduct,
  listProducts,
  updateProduct,
  uploadProductImage,
} from '../controllers/admin-product-controller'
import { listUsers } from '../controllers/admin-user-controller'
import { downloadInvoiceAsAdmin } from '../controllers/invoice-controller'
import {
  getOrder,
  listOrders,
  updateOrderStatus,
} from '../controllers/admin-order-controller'
import { requireAdmin, requireAuth } from '../middleware/require-auth'
import { uploadErrorHandler, uploadSingleImage } from '../middleware/upload'
import { validate } from '../middleware/validate'
import { asyncHandler } from '../utils/async-handler'

/** Routes 20–28 in shared/API.md. */
export const adminRouter: Router = Router()

const idParams = z.object({ id: idSchema })

/**
 * The real admin boundary. Every path below is behind both guards — the
 * frontend's route guards are for UX only (CLAUDE.md section 5).
 */
adminRouter.use('/admin', requireAuth, requireAdmin)

/* ----------------------------------------------------------------- products */

adminRouter.get(
  '/admin/products',
  validate({ query: productListQuerySchema }),
  asyncHandler(listProducts),
)

adminRouter.post(
  '/admin/products',
  validate({ body: createProductRequestSchema }),
  asyncHandler(createProduct),
)

adminRouter.get(
  '/admin/products/:id',
  validate({ params: idParams }),
  asyncHandler(getProduct),
)

adminRouter.put(
  '/admin/products/:id',
  validate({ params: idParams, body: updateProductRequestSchema }),
  asyncHandler(updateProduct),
)

adminRouter.delete(
  '/admin/products/:id',
  validate({ params: idParams }),
  asyncHandler(deleteProduct),
)

/* ------------------------------------------------------------------ uploads */

// `uploadErrorHandler` sits between multer and the handler because multer
// rejects an oversized or non-image file before the handler ever runs.
adminRouter.post('/admin/uploads', uploadSingleImage, uploadErrorHandler, asyncHandler(uploadProductImage))

/* -------------------------------------------------------------------- users */

adminRouter.get(
  '/admin/users',
  validate({ query: adminUserListQuerySchema }),
  asyncHandler(listUsers),
)

/* ------------------------------------------------------------------- orders */

adminRouter.get(
  '/admin/orders',
  validate({ query: adminOrderListQuerySchema }),
  asyncHandler(listOrders),
)

adminRouter.get('/admin/orders/:id', validate({ params: idParams }), asyncHandler(getOrder))

adminRouter.patch(
  '/admin/orders/:id/status',
  validate({ params: idParams, body: updateOrderStatusRequestSchema }),
  asyncHandler(updateOrderStatus),
)

// The same tax invoice the customer gets, for any order.
adminRouter.get(
  '/admin/orders/:id/invoice',
  validate({ params: idParams }),
  asyncHandler(downloadInvoiceAsAdmin),
)
