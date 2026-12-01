import { useState, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { LayoutDashboard, LogOut, Menu, Package, ShoppingBag, Store, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useAuth } from '@/hooks/use-auth'
import { Logo } from './Logo'

const ADMIN_LINKS = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { to: '/admin/products', label: 'Products', icon: Package, exact: false },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingBag, exact: false },
  { to: '/admin/users', label: 'Users', icon: Users, exact: false },
] as const

function AdminNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-1 p-3">
      {ADMIN_LINKS.map(({ to, label, icon: Icon, exact }) => (
        <Link
          key={to}
          to={to}
          activeOptions={{ exact }}
          onClick={onNavigate}
          className="text-muted-foreground hover:bg-muted hover:text-foreground flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors"
          activeProps={{ className: 'bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary' }}
        >
          <Icon className="size-4" />
          {label}
        </Link>
      ))}
    </nav>
  )
}

/** Admin chrome: a fixed sidebar on desktop, a drawer on tablet and phone. */
export function AdminShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)

  return (
    <div className="flex min-h-dvh">
      <aside className="bg-muted/30 hidden w-60 shrink-0 flex-col border-r lg:flex">
        <div className="flex h-16 items-center px-5">
          <Logo />
        </div>
        <Separator />
        <AdminNav />
        <div className="mt-auto p-3">
          <Separator className="mb-3" />
          <Button asChild variant="ghost" size="sm" className="w-full justify-start">
            <Link to="/">
              <Store className="size-4" />
              View storefront
            </Link>
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="bg-background sticky top-0 z-30 flex h-16 items-center gap-3 border-b px-4 sm:px-6">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                aria-label="Open admin menu"
              >
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 p-0">
              <SheetHeader className="h-16 justify-center px-5">
                <SheetTitle className="text-left">
                  <Logo />
                </SheetTitle>
              </SheetHeader>
              <Separator />
              <AdminNav onNavigate={() => setOpen(false)} />
            </SheetContent>
          </Sheet>

          <p className="text-sm font-semibold">Admin panel</p>

          <div className="ml-auto flex items-center gap-3">
            {user ? (
              <span className="text-muted-foreground hidden text-sm sm:inline">{user.email}</span>
            ) : null}
            <Button variant="outline" size="sm" onClick={logout}>
              <LogOut className="size-4" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  )
}
