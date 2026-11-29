import { Link } from '@tanstack/react-router'
import { Compass, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteHeader } from '@/components/layout/SiteHeader'

/**
 * Root 404. Rendered with the full storefront chrome, so a wrong link feels
 * like a wrong turn rather than a dead end.
 */
export function NotFoundPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col items-center justify-center px-4 py-20 text-center sm:px-6">
        <div className="bg-muted text-muted-foreground flex size-14 items-center justify-center rounded-full">
          <Compass className="size-7" />
        </div>
        <p className="text-muted-foreground mt-6 text-sm font-medium">404</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          We could not find that page
        </h1>
        <p className="text-muted-foreground mt-3 max-w-md text-pretty">
          The link may be out of date, or the page may have moved. Everything we stock is still a
          click away.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild>
            <Link to="/products">
              <Search className="size-4" />
              Browse products
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/">Go to the homepage</Link>
          </Button>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
