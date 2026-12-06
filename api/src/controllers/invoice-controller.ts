import type { Request, Response } from 'express'
import { currentUser } from '../middleware/require-auth'
import { validParams } from '../middleware/validate'
import { OrderModel, type OrderDoc } from '../models/order'
import { UserModel } from '../models/user'
import { hasDownloadableInvoice } from '../services/invoice-service'
import { renderInvoicePdf } from '../services/invoice-pdf'
import { AppError, notFound } from '../utils/app-error'

/**
 * Invoice downloads — routes 16b and 25a in shared/API.md.
 *
 * The PDF is built on the server rather than in the browser on purpose: a tax
 * invoice is a record of what was charged, and the invoice number, the tax
 * split and the totals all have to come from the database. A browser-rendered
 * invoice would be a picture of whatever the client believed.
 */

/** Everything the two handlers below share once an order has been found. */
async function sendInvoice(res: Response, order: OrderDoc): Promise<void> {
  if (!hasDownloadableInvoice(order)) {
    throw new AppError(
      409,
      'INVOICE_NOT_AVAILABLE',
      'An invoice is issued once an order has been paid for.',
    )
  }

  // The order stores only a user id, and the invoice has to name a person.
  const user = await UserModel.findById(order.user).select('name email')

  const pdf = await renderInvoicePdf(order, {
    // The address is the better name to bill — it is who the customer said the
    // goods were for — and the account name is the fallback.
    name: order.address.fullName || user?.name || 'Customer',
    email: user?.email ?? '',
  })

  /**
   * `attachment` so the browser saves it instead of navigating to it, and a
   * filename built from the invoice number with the slashes swapped out:
   * `BE/26-27/0001.pdf` would be read as a path.
   */
  const filename = `${(order.invoiceNumber ?? 'invoice').replace(/[^\w-]+/g, '-')}.pdf`

  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
  res.setHeader('Content-Length', pdf.length)
  // Never cached by a shared proxy: this is one customer's tax document.
  res.setHeader('Cache-Control', 'private, no-store')
  res.status(200).send(pdf)
}

/**
 * GET /orders/:id/invoice
 *
 * Scoped to the signed-in user in the query itself, like `GET /orders/:id`, so
 * another customer's invoice is a 404 rather than a 403 and order ids cannot
 * be probed (CLAUDE.md section 7).
 */
export async function downloadInvoice(req: Request, res: Response): Promise<void> {
  const { id } = validParams<{ id: string }>(req)
  const user = currentUser(req)

  const order = await OrderModel.findOne({ _id: id, user: user._id })
  if (!order) throw notFound('That order does not exist.')

  await sendInvoice(res, order)
}

/** GET /admin/orders/:id/invoice — the same document, for any order. */
export async function downloadInvoiceAsAdmin(req: Request, res: Response): Promise<void> {
  const { id } = validParams<{ id: string }>(req)

  const order = await OrderModel.findById(id)
  if (!order) throw notFound('That order does not exist.')

  await sendInvoice(res, order)
}
