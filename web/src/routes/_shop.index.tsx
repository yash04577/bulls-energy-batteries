import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, BatteryCharging, ShieldCheck, Truck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ProductCard } from '@/components/ProductCard'
import { ProductGridSkeleton } from '@/components/Skeletons'
import { ErrorState } from '@/components/ErrorState'
import { EmptyState } from '@/components/EmptyState'
import { productService } from '@/services'

export const Route = createFileRoute('/_shop/')({
  component: LandingPage,
})

const TRUST_POINTS = [
  { icon: ShieldCheck, title: 'Genuine cells', body: 'Sourced stock with matching date codes.' },
  { icon: Truck, title: 'Shipped across India', body: 'Dispatched within two working days.' },
  { icon: BatteryCharging, title: 'Built for packs', body: 'Capacity-matched on request.' },
] as const

/**
 * Landing page. A placeholder shell for task 1.3, which adds the full hero,
 * category rail and SEO meta — but wired to the real service so the loading,
 * error and empty states are exercised today.
 */
function LandingPage() {
  const featured = useQuery({
    queryKey: ['products', 'featured'],
    queryFn: () => productService.listFeatured(8),
  })

  return (
    <div className="flex flex-col gap-16">
      <section className="bg-muted/40 relative overflow-hidden rounded-2xl border px-6 py-16 text-center sm:px-12 sm:py-24">
        <p className="text-primary text-sm font-medium tracking-wide uppercase">
          Lithium cells &amp; pack parts
        </p>
        <h1 className="mx-auto mt-3 max-w-2xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          Power your build with cells you can trust
        </h1>
        <p className="text-muted-foreground mx-auto mt-4 max-w-xl text-base text-pretty sm:text-lg">
          18650s, 21700s, LiFePO4 banks, BMS boards and the chargers that match them — all in one
          place.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild size="lg">
            <Link to="/products">
              Browse products
              <ArrowRight className="size-4" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/support">Talk to us</Link>
          </Button>
        </div>
      </section>

      <section className="grid gap-6 sm:grid-cols-3">
        {TRUST_POINTS.map(({ icon: Icon, title, body }) => (
          <div key={title} className="flex items-start gap-3 rounded-xl border p-5">
            <Icon className="text-primary mt-0.5 size-5 shrink-0" />
            <div>
              <h2 className="text-sm font-medium">{title}</h2>
              <p className="text-muted-foreground mt-1 text-sm">{body}</p>
            </div>
          </div>
        ))}
      </section>

      <section>
        <div className="mb-6 flex items-end justify-between gap-4">
          <h2 className="text-xl font-semibold tracking-tight">New arrivals</h2>
          <Button asChild variant="ghost" size="sm">
            <Link to="/products">
              View all
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>

        {featured.isPending ? (
          <ProductGridSkeleton count={8} />
        ) : featured.isError ? (
          <ErrorState error={featured.error} onRetry={() => void featured.refetch()} />
        ) : featured.data.length === 0 ? (
          <EmptyState title="No products yet" description="Check back shortly." />
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
            {featured.data.map((product, i) => (
              <ProductCard key={product.id} product={product} priority={i < 4} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
