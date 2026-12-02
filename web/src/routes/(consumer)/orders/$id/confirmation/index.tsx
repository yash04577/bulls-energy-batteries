import { useEffect, useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, Clock, Loader2, PackageX, XCircle } from 'lucide-react'
import type { Order } from '@store/shared'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { ListSkeleton } from '@/components/Skeletons'
import { OrderDetail } from '@/components/OrderDetail'
import { RequireAuth } from '@/components/RequireAuth'
import { useAuth } from '@/hooks/use-auth'
import { useCart } from '@/hooks/use-cart'
import { forgetPlacedOrder, wasPlacedInThisSession } from '@/lib/checkout-session'
import { isApiError } from '@/lib/api-error'
import { seo } from '@/lib/seo'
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

/**
 * How long to keep asking whether a `pending` order has been paid.
 *
 * `/payments/verify` is the fast path but not the authority — the Razorpay
 * webhook is, and it can land after the browser gets back here (or instead of
 * verify entirely, if the customer closed the tab). On a cold free-tier API
 * that round trip is slow, so the page waits rather than telling someone who
 * has just paid that their order is unpaid.
 */
const POLL_INTERVAL_MS = 1500
const POLL_TIMEOUT_MS = 15_000

function ConfirmationPage() {
  const { id } = Route.useParams()
  const { user } = useAuth()
  const { clear } = useCart()

  /** Set once the wait is over, so we stop polling and change what we say. */
  const [gaveUp, setGaveUp] = useState(false)

  const order = useQuery({
    queryKey: ['orders', 'detail', id],
    queryFn: () => orderService.getById(id),
    enabled: Boolean(user),
    retry: false,
    refetchInterval: (query) =>
      query.state.data?.status === 'pending' && !gaveUp ? POLL_INTERVAL_MS : false,
  })

  const status = order.data?.status
  const waiting = status === 'pending' && !gaveUp

  // One wall-clock deadline for the whole wait, rather than a count of
  // attempts — a slow API must not earn itself extra ones. The timeout is
  // async, so nothing sets state synchronously inside an effect.
  useEffect(() => {
    if (!waiting) return
    const timer = setTimeout(() => setGaveUp(true), POLL_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [waiting])

  /*
   * The cart is cleared here and nowhere else, and only once the order is
   * genuinely paid — never on "we sent you to Razorpay". `wasPlacedInThisSession`
   * keeps an old or shared confirmation link from wiping an unrelated cart.
   */
  useEffect(() => {
    if (status !== 'paid') return
    if (!wasPlacedInThisSession(id)) return
    clear()
    forgetPlacedOrder()
  }, [status, id, clear])

  if (order.isPending) return <ListSkeleton rows={3} />

  if (order.isError) {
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

  return (
    <div className="mx-auto max-w-3xl">
      <ConfirmationHeader order={order.data} waiting={waiting} />
      <div className="mt-8">
        <OrderDetail order={order.data} />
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

function ConfirmationHeader({ order, waiting }: { order: Order; waiting: boolean }) {
  const paid = order.status === 'paid'
  const failed = order.status === 'failed' || order.status === 'cancelled'

  return (
    <header className="text-center">
      {paid ? (
        <CheckCircle2 className="text-success mx-auto size-12" />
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
            : waiting
              ? 'Checking with the payment provider — this takes a few seconds.'
              : 'We have not received the payment for this order yet. If you were charged, it will appear here shortly.'}
      </p>

      {waiting ? (
        <p
          className="text-muted-foreground mt-3 flex items-center justify-center gap-2 text-sm"
          aria-live="polite"
        >
          <Loader2 className="size-4 animate-spin" />
          Confirming your payment…
        </p>
      ) : null}
    </header>
  )
}
