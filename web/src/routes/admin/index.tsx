import { createFileRoute, Link } from '@tanstack/react-router'
import { Package, ShoppingBag, Users } from 'lucide-react'

export const Route = createFileRoute('/admin/')({
  component: AdminDashboard,
})

const SECTIONS = [
  {
    to: '/admin/products',
    label: 'Products',
    icon: Package,
    body: 'Create, edit and delist items.',
  },
  {
    to: '/admin/orders',
    label: 'Orders',
    icon: ShoppingBag,
    body: 'Track and advance order status.',
  },
  { to: '/admin/users', label: 'Users', icon: Users, body: 'Browse registered customers.' },
] as const

/** Task 1.6 builds the real admin screens; this is the landing card grid. */
function AdminDashboard() {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
      <p className="text-muted-foreground mt-1 text-sm">Manage the store.</p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SECTIONS.map(({ to, label, icon: Icon, body }) => (
          <Link
            key={to}
            to={to}
            className="hover:border-primary focus-visible:ring-ring rounded-xl border p-5 transition-colors focus-visible:ring-2 focus-visible:outline-none"
          >
            <Icon className="text-primary size-5" />
            <h2 className="mt-3 text-sm font-medium">{label}</h2>
            <p className="text-muted-foreground mt-1 text-sm">{body}</p>
          </Link>
        ))}
      </div>
    </div>
  )
}
