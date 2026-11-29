import { Link, createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, Clock, PackageX, XCircle } from 'lucide-react'
import type { Order } from '@store/shared'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { ListSkeleton } from '@/components/Skeletons'
import { OrderStatusBadge } from '@/components/OrderStatusBadge'
import { RequireAuth } from '@/components/RequireAuth'
import { useAuth } from '@/hooks/use-auth'
import { formatDateTime, formatOrderRef, formatPrice } from '@/lib/format'
import { seo } from '@/lib/seo'
import { isApiError } from '@/lib/api-error'
import { orderService } from '@/services'

export const Route = createFileRoute('/(consumer)/orders/$id/confirmation/')({
  head: () => ({
    meta: [
      ...seo({ title: 'Order confirmation', description: 'Your order has been placed.' }),
      { name: 'robots', content: 'noindex' },
    ],
  }),
  component: () => (
    <RequireAuth>
      <ConfirmationPage />
    </RequireAuth>
  ),
})

function ConfirmationPage() {
  const { id } = Route.useParams()
  const { user } = useAuth()

  const order = useQuery({
    queryKey: ['orders', 'detail', id],
    queryFn: () => orderService.getById(id, user!.id),
    enabled: Boolean(user),
    retry: false,
  })

  if (order.isPending) return <ListSkeleton rows={3} />

  if (order.isError) {
    // Someone else's order is a 404, not a 403, so ids cannot be probed.
    if (isApiError(order.error) && order.error.status === 404) {
      return (
        <EmptyState
          icon={PackageX}
          title="We could not find that order"
          description="It may belong to a different account."
          action={
            <Button asChild>
              <Link to="/orders">View your orders</Link>
            </Button>
          }
        />
      )
    }
    return <ErrorState error={order.error} onRetry={() => void order.refetch()} />
  }

  return <OrderConfirmation order={order.data} />
}

function OrderConfirmation({ order }: { order: Order }) {
  const paid = order.status === 'paid'
  const failed = order.status === 'failed' || order.status === 'cancelled'

  return (
    <div className="mx-auto max-w-2xl">
      <header className="text-center">
        {paid ? (
          <CheckCircle2 className="text-primary mx-auto size-12" />
        ) : failed ? (
          <XCircle className="text-destructive mx-auto size-12" />
        ) : (
          <Clock className="text-muted-foreground mx-auto size-12" />
        )}

        <h1 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">
          {paid
            ? 'Thank you for your order'
            : failed
              ? 'This order was not completed'
              : 'Your order is awaiting payment'}
        </h1>
        <p className="text-muted-foreground mt-2 text-sm">
          {paid
            ? 'We have emailed you a receipt. We will be in touch about delivery.'
            : failed
              ? 'No payment was taken. You can place the order again from your cart.'
              : 'We have not received the payment for this order yet.'}
        </p>
      </header>

      <div className="mt-8 rounded-xl border">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <p className="text-muted-foreground text-xs">Order</p>
            <p className="font-medium tabular-nums">{formatOrderRef(order.id)}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Placed</p>
            <p className="text-sm">{formatDateTime(order.createdAt)}</p>
          </div>
          <OrderStatusBadge status={order.status} />
        </div>

        <Separator />

        <ul className="flex flex-col divide-y">
          {order.items.map((item) => (
            <li key={item.productId} className="flex items-center gap-4 p-5">
              <div className="bg-muted size-14 shrink-0 overflow-hidden rounded-lg">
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
              </div>
              <div className="min-w-0 flex-1">
                {/* The snapshot is what we show, not the live product — later
                    price or name changes must not rewrite order history. */}
                <p className="text-sm font-medium">{item.name}</p>
                <p className="text-muted-foreground text-xs">
                  {formatPrice(item.price)} × {item.quantity}
                </p>
              </div>
              <p className="text-sm font-medium tabular-nums">
                {formatPrice(item.price * item.quantity)}
              </p>
            </li>
          ))}
        </ul>

        <Separator />

        <div className="flex items-baseline justify-between p-5">
          <span className="font-medium">Total paid</span>
          <span className="text-lg font-semibold tabular-nums">{formatPrice(order.amount)}</span>
        </div>
      </div>

      <div className="mt-6 rounded-xl border p-5">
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
      </div>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link to="/orders">View your orders</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/products">Continue shopping</Link>
        </Button>
      </div>
    </div>
  )
}
