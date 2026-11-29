import { Outlet, createFileRoute } from '@tanstack/react-router'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteHeader } from '@/components/layout/SiteHeader'

/**
 * Storefront layout: header and footer around every customer-facing page.
 * Pathless, so it adds chrome without adding a URL segment.
 */
export const Route = createFileRoute('/(consumer)')({
  component: ShopLayout,
})

function ShopLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  )
}
