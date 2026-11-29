import { Link, createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { IndianRupee, Package, ShoppingBag, Users } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { adminService } from '@/services'
import { formatPrice } from '@/lib/format'
import { SITE_NAME } from '@/lib/seo'

export const Route = createFileRoute('/admin/')({
  head: () => ({ meta: [{ title: `Dashboard — Admin — ${SITE_NAME}` }] }),
  component: AdminDashboard,
})

/** Statuses that mean the money actually arrived. */
const EARNING_STATUSES = new Set(['paid', 'shipped', 'delivered'])

function AdminDashboard() {
  // One page of each, big enough to summarise the Phase 1 mock data. The real
  // dashboard gets proper aggregate endpoints rather than counting client-side.
  const products = useQuery({
    queryKey: ['admin', 'dashboard', 'products'],
    queryFn: () => adminService.listProducts({ sort: 'newest', page: 1, pageSize: 60 }),
  })
  const users = useQuery({
    queryKey: ['admin', 'dashboard', 'users'],
    queryFn: () => adminService.listUsers({ page: 1, pageSize: 60 }),
  })
  const orders = useQuery({
    queryKey: ['admin', 'dashboard', 'orders'],
    queryFn: () => adminService.listOrders({ page: 1, pageSize: 60 }),
  })

  const rows = orders.data?.data ?? []
  const paidOrders = rows.filter((order) => EARNING_STATUSES.has(order.status))
  const revenue = paidOrders.reduce((sum, order) => sum + order.amount, 0)
  const needsAction = rows.filter((order) => order.status === 'paid').length

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
      <p className="text-muted-foreground mt-1 text-sm">
        {needsAction > 0
          ? `${needsAction} paid ${needsAction === 1 ? 'order is' : 'orders are'} waiting to be shipped.`
          : 'Nothing is waiting to be shipped.'}
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Revenue"
          icon={IndianRupee}
          loading={orders.isPending}
          failed={orders.isError}
          value={formatPrice(revenue)}
          detail={`${paidOrders.length} paid orders`}
        />
        <Stat
          label="Orders"
          icon={ShoppingBag}
          loading={orders.isPending}
          failed={orders.isError}
          value={String(orders.data?.total ?? 0)}
          detail={`${needsAction} to ship`}
          to="/admin/orders"
        />
        <Stat
          label="Products"
          icon={Package}
          loading={products.isPending}
          failed={products.isError}
          value={String(products.data?.total ?? 0)}
          detail={`${products.data?.data.filter((p) => !p.inStock).length ?? 0} out of stock`}
          to="/admin/products"
        />
        <Stat
          label="Users"
          icon={Users}
          loading={users.isPending}
          failed={users.isError}
          value={String(users.data?.total ?? 0)}
          detail={`${users.data?.data.filter((u) => u.role === 'admin').length ?? 0} admin`}
          to="/admin/users"
        />
      </div>
    </div>
  )
}

function Stat({
  label,
  icon: Icon,
  value,
  detail,
  loading,
  failed,
  to,
}: {
  label: string
  icon: typeof Package
  value: string
  detail: string
  loading: boolean
  /** A failed query must not look like a real zero. */
  failed: boolean
  to?: '/admin/orders' | '/admin/products' | '/admin/users'
}) {
  const body = (
    <>
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{label}</p>
        <Icon className="text-muted-foreground size-4" />
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-7 w-24" />
      ) : failed ? (
        <p className="text-muted-foreground mt-3 text-2xl font-semibold">&mdash;</p>
      ) : (
        <p className="mt-3 text-2xl font-semibold tabular-nums">{value}</p>
      )}
      <p className="text-muted-foreground mt-1 text-xs">
        {loading ? '\u00a0' : failed ? 'Could not load' : detail}
      </p>
    </>
  )

  if (!to) return <div className="rounded-xl border p-5">{body}</div>

  return (
    <Link
      to={to}
      className="hover:border-primary focus-visible:ring-ring rounded-xl border p-5 transition-colors focus-visible:ring-2 focus-visible:outline-none"
    >
      {body}
    </Link>
  )
}
