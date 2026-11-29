import { Link, createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Search, ShoppingBag } from 'lucide-react'
import { orderStatusSchema, type OrderStatus } from '@store/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { TableSkeleton } from '@/components/Skeletons'
import { Pagination } from '@/components/Pagination'
import { orderStatusLabel } from '@/components/OrderStatusBadge'
import { OrderStatusSelect } from '@/components/admin/OrderStatusSelect'
import { adminService } from '@/services'
import { formatDate, formatOrderRef, formatPrice } from '@/lib/format'
import { SITE_NAME } from '@/lib/seo'

const PAGE_SIZE = 20

interface AdminOrderSearch {
  q?: string
  status?: OrderStatus
  page?: number
}

export const Route = createFileRoute('/admin/orders/')({
  head: () => ({ meta: [{ title: `Orders — Admin — ${SITE_NAME}` }] }),
  validateSearch: (search: Record<string, unknown>): AdminOrderSearch => {
    const out: AdminOrderSearch = {}
    const q = search.q === undefined || search.q === null ? '' : String(search.q).trim()
    if (q) out.q = q
    const status = orderStatusSchema.safeParse(search.status)
    if (status.success) out.status = status.data
    const page = Number(search.page)
    if (Number.isInteger(page) && page > 1) out.page = page
    return out
  },
  component: AdminOrdersPage,
})

function AdminOrdersPage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const page = search.page ?? 1

  const orders = useQuery({
    queryKey: ['admin', 'orders', search.q ?? '', search.status ?? 'all', page],
    queryFn: () =>
      adminService.listOrders({
        ...(search.q ? { q: search.q } : {}),
        ...(search.status ? { status: search.status } : {}),
        page,
        pageSize: PAGE_SIZE,
      }),
  })

  return (
    <div>
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Orders</h1>
        <p className="text-muted-foreground mt-1 text-sm" aria-live="polite">
          {orders.isPending
            ? 'Loading…'
            : orders.isError
              ? ' '
              : `${orders.data.total} ${orders.data.total === 1 ? 'order' : 'orders'}`}
        </p>
      </header>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <form
          role="search"
          className="max-w-sm flex-1"
          onSubmit={(event) => {
            event.preventDefault()
            const value = String(new FormData(event.currentTarget).get('q') ?? '').trim()
            void navigate({
              search: (prev) => ({ ...prev, q: value || undefined, page: undefined }),
              replace: true,
            })
          }}
        >
          <label htmlFor="admin-order-search" className="sr-only">
            Search orders
          </label>
          <div className="relative">
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <Input
              id="admin-order-search"
              name="q"
              type="search"
              placeholder="Search by order id or customer email"
              defaultValue={search.q ?? ''}
              className="pl-9"
            />
          </div>
        </form>

        <div className="flex items-center gap-2">
          <label htmlFor="admin-order-status" className="text-muted-foreground text-sm">
            Status
          </label>
          <Select
            value={search.status ?? 'all'}
            onValueChange={(value) =>
              void navigate({
                search: (prev) => ({
                  ...prev,
                  status: value === 'all' ? undefined : (value as OrderStatus),
                  page: undefined,
                }),
                replace: true,
              })
            }
          >
            <SelectTrigger id="admin-order-status" size="sm" className="w-44">
              <SelectValue>
                {search.status ? orderStatusLabel(search.status) : 'All statuses'}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {orderStatusSchema.options.map((status) => (
                <SelectItem key={status} value={status}>
                  {orderStatusLabel(status)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="mt-6">
        {orders.isPending ? (
          <TableSkeleton rows={8} columns={5} />
        ) : orders.isError ? (
          <ErrorState error={orders.error} onRetry={() => void orders.refetch()} />
        ) : orders.data.data.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="No orders match those filters"
            action={
              <Button
                variant="outline"
                onClick={() => void navigate({ search: {}, replace: true })}
              >
                Clear filters
              </Button>
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order</TableHead>
                    <TableHead className="min-w-48">Customer</TableHead>
                    <TableHead className="hidden lg:table-cell">Placed</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="min-w-52">Status</TableHead>
                    <TableHead className="w-20 text-right">View</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.data.data.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell className="font-medium tabular-nums">
                        {formatOrderRef(order.id)}
                        <span className="text-muted-foreground block text-xs font-normal lg:hidden">
                          {formatDate(order.createdAt)}
                        </span>
                      </TableCell>
                      <TableCell>
                        {order.user ? (
                          <>
                            <p className="truncate">{order.user.name}</p>
                            <p className="text-muted-foreground truncate text-xs">
                              {order.user.email}
                            </p>
                          </>
                        ) : (
                          <span className="text-muted-foreground">Deleted user</span>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground hidden lg:table-cell">
                        {formatDate(order.createdAt)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatPrice(order.amount)}
                      </TableCell>
                      <TableCell>
                        <OrderStatusSelect order={order} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button asChild variant="ghost" size="sm">
                          <Link to="/admin/orders/$id" params={{ id: order.id }}>
                            Open
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <Pagination
              className="mt-8"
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
