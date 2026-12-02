import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import {
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Package,
  Phone,
  Search,
  ShoppingCart,
  User2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useAuth } from '@/hooks/use-auth'
import { useCart } from '@/hooks/use-cart'
import { MAPS_URL, PHONES } from '@/lib/contact'
import { Logo } from './Logo'

const NAV_LINKS = [
  { to: '/products', label: 'All products' },
  { to: '/support', label: 'Support' },
] as const

export function SiteHeader() {
  const navigate = useNavigate()
  const { status, user, isAdmin, logout } = useAuth()
  const { count } = useCart()
  const [mobileOpen, setMobileOpen] = useState(false)

  function onSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const q = String(form.get('q') ?? '').trim()
    setMobileOpen(false)
    navigate({ to: '/products', search: q ? { q } : {} })
  }

  return (
    <div>
      {/* Scrolls away; only the header below it sticks. */}
      <ContactStrip />

      <header className="bg-background/95 supports-backdrop-filter:bg-background/80 sticky top-0 z-40 border-b shadow-sm backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:h-18 sm:gap-6 sm:px-6 lg:px-8">
          {/* Mobile nav */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-80">
              <SheetHeader>
                <SheetTitle className="text-left">
                  <Logo />
                </SheetTitle>
              </SheetHeader>

              <nav className="flex flex-col gap-1 px-4">
                {NAV_LINKS.map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    onClick={() => setMobileOpen(false)}
                    className="hover:bg-muted rounded-lg px-3 py-2.5 text-sm font-medium transition-colors"
                    activeProps={{ className: 'bg-muted text-primary' }}
                  >
                    {link.label}
                  </Link>
                ))}
                <Separator className="my-2" />
                <Link
                  to="/orders"
                  onClick={() => setMobileOpen(false)}
                  className="hover:bg-muted rounded-lg px-3 py-2.5 text-sm font-medium transition-colors"
                >
                  My orders
                </Link>
                <Link
                  to="/profile"
                  onClick={() => setMobileOpen(false)}
                  className="hover:bg-muted rounded-lg px-3 py-2.5 text-sm font-medium transition-colors"
                >
                  Profile
                </Link>

                <Separator className="my-2" />
                <p className="text-muted-foreground px-3 pb-1 text-xs font-semibold tracking-wider uppercase">
                  Call us
                </p>
                {PHONES.map((phone) => (
                  <a
                    key={phone.href}
                    href={phone.href}
                    className="hover:bg-muted flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors"
                  >
                    <Phone className="text-primary size-4 shrink-0" />
                    {phone.display}
                  </a>
                ))}
                <a
                  href={MAPS_URL}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="hover:bg-muted flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors"
                >
                  <MapPin className="text-primary size-4 shrink-0" />
                  Find our store
                </a>
              </nav>
            </SheetContent>
          </Sheet>

          <Logo />

          <nav className="hidden items-center gap-1 md:flex">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="text-muted-foreground hover:bg-muted hover:text-foreground rounded-lg px-3 py-2 text-sm font-medium transition-colors"
                activeProps={{ className: 'text-foreground bg-muted' }}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <form
            role="search"
            onSubmit={onSearch}
            className="ml-auto hidden max-w-sm flex-1 sm:block"
          >
            <label htmlFor="site-search" className="sr-only">
              Search products
            </label>
            <div className="relative">
              <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
              <Input
                id="site-search"
                name="q"
                type="search"
                placeholder="Search cells, chargers…"
                className="bg-muted/50 focus-visible:bg-background pl-9"
              />
            </div>
          </form>

          <div className="ml-auto flex items-center gap-1 sm:ml-0 sm:gap-2">
            <Button asChild variant="ghost" size="icon" className="relative">
              <Link to="/cart" aria-label={`Cart, ${count} item${count === 1 ? '' : 's'}`}>
                <ShoppingCart className="size-5" />
                {/* Renders empty during SSR, then fills in after hydration. */}
                {count > 0 ? (
                  <span className="bg-primary text-primary-foreground ring-background absolute -top-0.5 -right-0.5 flex size-4.5 items-center justify-center rounded-full text-[10px] font-semibold ring-2">
                    {count > 9 ? '9+' : count}
                  </span>
                ) : null}
              </Link>
            </Button>

            {status === 'authenticated' && user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Account menu">
                    <User2 className="size-5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="font-normal">
                    <p className="text-sm font-medium">{user.name}</p>
                    <p className="text-muted-foreground truncate text-xs">{user.email}</p>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link to="/orders">
                      <Package className="size-4" />
                      My orders
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/profile">
                      <User2 className="size-4" />
                      Profile
                    </Link>
                  </DropdownMenuItem>
                  {isAdmin ? (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem asChild>
                        <Link to="/admin">
                          <LayoutDashboard className="size-4" />
                          Admin panel
                        </Link>
                      </DropdownMenuItem>
                    </>
                  ) : null}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={logout}>
                    <LogOut className="size-4" />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button asChild size="sm" className="hidden sm:inline-flex">
                <Link to="/login">Sign in</Link>
              </Button>
            )}
          </div>
        </div>
      </header>
    </div>
  )
}

/**
 * Thin bar above the header. A battery shop gets phone calls, so the numbers
 * sit above the fold on every page rather than only on the contact page.
 */
function ContactStrip() {
  return (
    <div className="bg-brand-ink text-brand-ink-foreground">
      <div className="mx-auto flex h-9 max-w-7xl items-center justify-between gap-4 px-4 text-xs sm:px-6 lg:px-8">
        <div className="flex items-center gap-4">
          {PHONES.map((phone, i) => (
            <a
              key={phone.href}
              href={phone.href}
              className={`hover:text-brand-gold flex items-center gap-1.5 font-medium transition-colors ${
                i === 0 ? '' : 'hidden sm:flex'
              }`}
            >
              <Phone className="size-3.5" />
              {phone.display}
            </a>
          ))}
        </div>

        <a
          href={MAPS_URL}
          target="_blank"
          rel="noreferrer noopener"
          className="hover:text-brand-gold flex items-center gap-1.5 font-medium transition-colors"
        >
          <MapPin className="size-3.5" />
          <span className="hidden sm:inline">Visit our store</span>
          <span className="sm:hidden">Store</span>
        </a>
      </div>
    </div>
  )
}
