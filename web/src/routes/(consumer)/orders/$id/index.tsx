import { Link, createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, PackageX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { ListSkeleton } from '@/components/Skeletons'
import { OrderDetail } from '@/components/OrderDetail'
import { ResumePaymentButton } from '@/components/ResumePaymentButton'
import { RequireAuth } from '@/components/RequireAuth'
import { useAuth } from '@/hooks/use-auth'
import { formatOrderRef } from '@/lib/format'
import { isApiError } from '@/lib/api-error'
import { seo } from '@/lib/seo'
import { orderService } from '@/services'

export const Route = createFileRoute('/(consumer)/orders/$id/')({
  head: () => ({
    meta: [
      ...seo({ title: 'Order', description: 'Order details.' }),
      { name: 'robots', content: 'noindex' },
    ],
  }),
  component: () => (
    <RequireAuth>
      <OrderDetailPage />
    </RequireAuth>
  ),
})

function OrderDetailPage() {
  const { id } = Route.useParams()
  const { user } = useAuth()

  const order = useQuery({
    queryKey: ['orders', 'detail', id],
    queryFn: () => orderService.getById(id),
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
              <Link to="/orders">Back to your orders</Link>
            </Button>
          }
        />
      )
    }
    return <ErrorState error={order.error} onRetry={() => void order.refetch()} />
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        to="/orders"
        className="text-muted-foreground hover:text-foreground mb-6 inline-flex items-center text-sm transition-colors"
      >
        <ChevronLeft className="mr-1 size-4" />
        Your orders
      </Link>

      <h1 className="mb-6 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
        Order {formatOrderRef(order.data.id)}
      </h1>

      {order.data.status === 'pending' ? (
        <div className="bg-muted/40 mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
          <div>
            <p className="text-sm font-medium">This order has not been paid for yet</p>
            <p className="text-muted-foreground mt-0.5 text-sm">
              Finish paying for it here — it will not be placed a second time.
            </p>
          </div>
          <ResumePaymentButton order={order.data} />
        </div>
      ) : null}

      <OrderDetail order={order.data} />
    </div>
  )
}
