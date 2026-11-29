import { Link, createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, Clock, PackageX, XCircle } from 'lucide-react'
import type { Order } from '@store/shared'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { ListSkeleton } from '@/components/Skeletons'
import { OrderDetail } from '@/components/OrderDetail'
import { RequireAuth } from '@/components/RequireAuth'
import { useAuth } from '@/hooks/use-auth'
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
      <ConfirmationHeader order={order.data} />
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

function ConfirmationHeader({ order }: { order: Order }) {
  const paid = order.status === 'paid'
  const failed = order.status === 'failed' || order.status === 'cancelled'

  return (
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
  )
}
