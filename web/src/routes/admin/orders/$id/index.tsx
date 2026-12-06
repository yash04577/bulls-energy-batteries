import { Link, createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, Mail } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { ListSkeleton } from '@/components/Skeletons'
import { OrderDetail } from '@/components/OrderDetail'
import { OrderStatusSelect } from '@/components/admin/OrderStatusSelect'
import { adminService } from '@/services'
import { formatOrderRef } from '@/lib/format'
import { isApiError } from '@/lib/api-error'
import { SITE_NAME } from '@/lib/seo'

export const Route = createFileRoute('/admin/orders/$id/')({
  head: () => ({ meta: [{ title: `Order — Admin — ${SITE_NAME}` }] }),
  component: AdminOrderDetailPage,
})

function AdminOrderDetailPage() {
  const { id } = Route.useParams()

  const order = useQuery({
    queryKey: ['admin', 'orders', 'detail', id],
    queryFn: () => adminService.getOrder(id),
    retry: false,
  })

  if (order.isPending) return <ListSkeleton rows={3} />

  if (order.isError) {
    if (isApiError(order.error) && order.error.status === 404) {
      return (
        <EmptyState
          title="That order does not exist"
          action={
            <Button asChild>
              <Link to="/admin/orders">Back to orders</Link>
            </Button>
          }
        />
      )
    }
    return <ErrorState error={order.error} onRetry={() => void order.refetch()} />
  }

  const { user } = order.data

  return (
    <div className="max-w-3xl">
      <Link
        to="/admin/orders"
        className="text-muted-foreground hover:text-foreground mb-6 inline-flex items-center text-sm transition-colors"
      >
        <ChevronLeft className="mr-1 size-4" />
        Orders
      </Link>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight tabular-nums">
            Order {formatOrderRef(order.data.id)}
          </h1>
          {user ? (
            <p className="text-muted-foreground mt-1 flex items-center gap-1.5 text-sm">
              <Mail className="size-3.5" />
              <a href={`mailto:${user.email}`} className="hover:text-foreground transition-colors">
                {user.name} · {user.email}
              </a>
            </p>
          ) : (
            <p className="text-muted-foreground mt-1 text-sm">Customer account deleted</p>
          )}
        </div>
        <OrderStatusSelect order={order.data} size="default" />
      </div>

      <OrderDetail order={order.data} asAdmin />
    </div>
  )
}
