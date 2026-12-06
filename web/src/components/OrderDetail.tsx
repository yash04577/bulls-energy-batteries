import { Link } from '@tanstack/react-router'
import type { Order } from '@store/shared'
import { Separator } from '@/components/ui/separator'
import { InvoiceDownloadButton } from '@/components/InvoiceDownloadButton'
import { OrderStatusBadge } from '@/components/OrderStatusBadge'
import { OrderTotals } from '@/components/OrderTotals'
import { formatDateTime, formatOrderRef, formatPrice } from '@/lib/format'

/**
 * The body of an order: items, totals, address and payment reference.
 * Shared by the order detail page and the confirmation page, so the two can
 * never show the same order differently.
 *
 * Everything here comes from the order's **snapshot** — never the live
 * product — so later price or name changes cannot rewrite history
 * (CLAUDE.md section 6.6).
 */
export function OrderDetail({
  order,
  /** Fetch the invoice through the admin route rather than the customer one. */
  asAdmin = false,
}: {
  order: Order
  asAdmin?: boolean
}) {
  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-xl border">
        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <p className="text-muted-foreground text-xs">Order</p>
            <p className="font-medium tabular-nums">{formatOrderRef(order.id)}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Placed</p>
            <p className="text-sm">{formatDateTime(order.createdAt)}</p>
          </div>
          {order.paidAt ? (
            <div>
              <p className="text-muted-foreground text-xs">Paid</p>
              <p className="text-sm">{formatDateTime(order.paidAt)}</p>
            </div>
          ) : null}
          <OrderStatusBadge status={order.status} />
        </div>

        <Separator />

        <ul className="flex flex-col divide-y">
          {order.items.map((item) => (
            <li key={item.productId} className="flex items-center gap-4 p-5">
              <Link
                to="/products/$slug"
                params={{ slug: item.slug }}
                className="bg-muted size-14 shrink-0 overflow-hidden rounded-lg"
              >
                {item.image ? (
                  <img
                    src={item.image}
                    alt=""
                    width={120}
                    height={120}
                    loading="lazy"
                    className="size-full object-cover"
                  />
                ) : null}
              </Link>
              <div className="min-w-0 flex-1">
                <Link
                  to="/products/$slug"
                  params={{ slug: item.slug }}
                  className="hover:text-primary text-sm font-medium transition-colors"
                >
                  {item.name}
                </Link>
                <p className="text-muted-foreground text-xs">
                  {formatPrice(item.price)} × {item.quantity}
                  {item.gstRate === undefined ? null : ` · GST ${item.gstRate}%`}
                </p>
              </div>
              <p className="text-sm font-medium tabular-nums">
                {formatPrice(item.price * item.quantity)}
              </p>
            </li>
          ))}
        </ul>

        <Separator />

        <div className="p-5">
          <OrderTotals tax={order.tax} amount={order.amount} />
        </div>
      </div>

      {order.invoiceNumber ? (
        <section className="bg-muted/40 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-5">
          <div>
            <h2 className="text-sm font-medium">Tax invoice</h2>
            <p className="text-muted-foreground mt-0.5 text-sm">
              <span className="font-mono">{order.invoiceNumber}</span>
              {order.invoiceDate ? ` · ${formatDateTime(order.invoiceDate)}` : null}
            </p>
          </div>
          <InvoiceDownloadButton order={order} asAdmin={asAdmin} />
        </section>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-xl border p-5">
          <h2 className="text-sm font-medium">Delivery address</h2>
          <address className="text-muted-foreground mt-2 text-sm not-italic">
            {order.address.fullName}
            <br />
            {order.address.line1}
            {order.address.line2 ? (
              <>
                <br />
                {order.address.line2}
              </>
            ) : null}
            <br />
            {order.address.city}, {order.address.state} {order.address.pincode}
            <br />
            {order.address.country}
            <br />
            {order.address.phone}
          </address>
        </section>

        <section className="rounded-xl border p-5">
          <h2 className="text-sm font-medium">Payment</h2>
          <dl className="text-muted-foreground mt-2 flex flex-col gap-1 text-sm">
            <div className="flex justify-between gap-3">
              <dt>Method</dt>
              <dd>Razorpay</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>Currency</dt>
              <dd>{order.currency}</dd>
            </div>
            {order.razorpayPaymentId ? (
              <div className="flex justify-between gap-3">
                <dt>Payment ID</dt>
                <dd className="truncate font-mono text-xs">{order.razorpayPaymentId}</dd>
              </div>
            ) : (
              <div className="flex justify-between gap-3">
                <dt>Status</dt>
                <dd>Not yet paid</dd>
              </div>
            )}
          </dl>
        </section>
      </div>
    </div>
  )
}
