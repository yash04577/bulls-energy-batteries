import { Link, createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, Package } from 'lucide-react'
import { orderStatusSchema, type OrderStatus } from '@store/shared'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { ListSkeleton } from '@/components/Skeletons'
import { InvoiceDownloadButton } from '@/components/InvoiceDownloadButton'
import { OrderStatusBadge, orderStatusLabel } from '@/components/OrderStatusBadge'
import { Pagination } from '@/components/Pagination'
import { RequireAuth } from '@/components/RequireAuth'
import { useAuth } from '@/hooks/use-auth'
import { formatDate, formatOrderRef, formatPrice } from '@/lib/format'
import { seo } from '@/lib/seo'
import { orderService } from '@/services'

const PAGE_SIZE = 10

interface OrderSearch {
  page?: number
  status?: OrderStatus
}

export const Route = createFileRoute('/(consumer)/orders/')({
  validateSearch: (search: Record<string, unknown>): OrderSearch => {
    const out: OrderSearch = {}
    const page = Number(search.page)
    if (Number.isInteger(page) && page > 1) out.page = page
    const status = orderStatusSchema.safeParse(search.status)
    if (status.success) out.status = status.data
    return out
  },
  head: () => ({
    meta: [
      ...seo({ title: 'Your orders', description: 'Your order history.' }),
      { name: 'robots', content: 'noindex' },
    ],
  }),
  component: () => (
    <RequireAuth>
      <OrdersPage />
    </RequireAuth>
  ),
})

function OrdersPage() {
  const { user } = useAuth()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  const page = search.page ?? 1

  const orders = useQuery({
    queryKey: ['orders', 'list', user?.id, search.status ?? 'all', page],
    queryFn: () =>
      orderService.list({
        page,
        pageSize: PAGE_SIZE,
        ...(search.status ? { status: search.status } : {}),
      }),
    enabled: Boolean(user),
  })

  return (
    <div className="mx-auto max-w-3xl">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Your orders</h1>
          <p className="text-muted-foreground mt-1 text-sm" aria-live="polite">
            {orders.isPending
              ? 'Loading…'
              : orders.isError
                ? ' '
                : `${orders.data.total} ${orders.data.total === 1 ? 'order' : 'orders'}`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="status" className="text-muted-foreground text-sm">
            Status
          </label>
          <Select
            value={search.status ?? 'all'}
            onValueChange={(value) =>
              void navigate({
                search: {
                  ...(value === 'all' ? {} : { status: value as OrderStatus }),
                },
                replace: true,
              })
            }
          >
            <SelectTrigger id="status" size="sm" className="w-44">
              <SelectValue>
                {search.status ? orderStatusLabel(search.status) : 'All orders'}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All orders</SelectItem>
              {orderStatusSchema.options.map((status) => (
                <SelectItem key={status} value={status}>
                  {orderStatusLabel(status)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </header>

      <div className="mt-8">
        {orders.isPending ? (
          <ListSkeleton rows={4} />
        ) : orders.isError ? (
          <ErrorState error={orders.error} onRetry={() => void orders.refetch()} />
        ) : orders.data.data.length === 0 ? (
          <EmptyState
            icon={Package}
            title={search.status ? 'No orders with that status' : 'No orders yet'}
            description={
              search.status
                ? 'Try clearing the status filter.'
                : 'Your orders will appear here once you place one.'
            }
            action={
              <Button asChild>
                <Link to="/products">Browse products</Link>
              </Button>
            }
          />
        ) : (
          <>
            <ul className="flex flex-col gap-3">
              {orders.data.data.map((order) => (
                <li
                  key={order.id}
                  className="hover:border-primary focus-within:ring-ring flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border p-4 transition-colors focus-within:ring-2"
                >
                  {/*
                    The link covers the row's content but not the button beside
                    it: a <button> nested inside an <a> is invalid HTML, and the
                    browser would swallow one of the two clicks.
                  */}
                  <Link
                    to="/orders/$id"
                    params={{ id: order.id }}
                    className="flex min-w-0 flex-1 items-center gap-4 focus-visible:outline-none"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="text-sm font-medium tabular-nums">
                          {formatOrderRef(order.id)}
                        </span>
                        <OrderStatusBadge status={order.status} />
                      </div>
                      <p className="text-muted-foreground mt-1 text-sm">
                        {formatDate(order.createdAt)} ·{' '}
                        {order.items.length === 1
                          ? order.items[0]!.name
                          : `${order.items.length} items`}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-semibold tabular-nums">
                      {formatPrice(order.amount)}
                    </span>
                    <ChevronRight className="text-muted-foreground size-4 shrink-0" />
                  </Link>

                  {/* Renders nothing until the order has been paid for. */}
                  <InvoiceDownloadButton order={order} variant="ghost" />
                </li>
              ))}
            </ul>

            <Pagination
              className="mt-10"
              page={orders.data.page}
              pageSize={orders.data.pageSize}
              total={orders.data.total}
              onPageChange={(next) =>
                void navigate({
                  search: (prev) => ({ ...prev, page: next > 1 ? next : undefined }),
                  replace: true,
                })
              }
            />
          </>
        )}
      </div>
    </div>
  )
}
