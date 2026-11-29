import { useState, type FormEvent } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  BatteryCharging,
  CircuitBoard,
  Package,
  PlugZap,
  ShieldCheck,
  Truck,
  Wrench,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ProductCard } from '@/components/ProductCard'
import { ProductGridSkeleton } from '@/components/Skeletons'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { productQueries } from '@/lib/queries'
import { canonical, seo } from '@/lib/seo'
import { useToast } from '@/hooks/use-toast'

export const Route = createFileRoute('/(consumer)/')({
  // Primes the cache on the server so the products are in the initial HTML.
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(productQueries.featured(8)),
      context.queryClient.ensureQueryData(productQueries.categories()),
    ])
  },
  head: () => ({
    meta: seo({
      title: 'Lithium cells, packs and chargers',
      description:
        'Genuine 18650 and 21700 cells, LiFePO4 banks, BMS boards and matching chargers. Shipped across India.',
      path: '/',
    }),
    links: canonical('/'),
  }),
  component: LandingPage,
})

const TRUST_POINTS = [
  {
    icon: ShieldCheck,
    title: 'Genuine cells',
    body: 'Sourced stock with matching date codes — never re-wraps.',
  },
  {
    icon: Truck,
    title: 'Shipped across India',
    body: 'Dispatched within two working days, tracked end to end.',
  },
  {
    icon: Wrench,
    title: 'Built for pack makers',
    body: 'Capacity-matched cells and the nickel, BMS and tools to join them.',
  },
] as const

/** Icons per category, so the rail reads at a glance. */
const CATEGORY_ICONS: Record<string, typeof Package> = {
  'Lithium Cells': BatteryCharging,
  'Battery Packs': Package,
  Chargers: PlugZap,
  'BMS & Accessories': CircuitBoard,
}

function LandingPage() {
  const featured = useQuery(productQueries.featured(8))
  const categories = useQuery(productQueries.categories())

  return (
    <div className="flex flex-col gap-16 sm:gap-20">
      <Hero />

      <section aria-labelledby="categories-heading">
        <h2 id="categories-heading" className="text-xl font-semibold tracking-tight sm:text-2xl">
          Shop by category
        </h2>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {categories.isPending
            ? Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="bg-muted h-28 animate-pulse rounded-xl" />
              ))
            : (categories.data ?? []).map((category) => {
                const Icon = CATEGORY_ICONS[category] ?? Package
                return (
                  <Link
                    key={category}
                    to="/products"
                    search={{ category }}
                    className="group hover:border-primary focus-visible:ring-ring flex h-28 flex-col justify-between rounded-xl border p-4 transition-colors focus-visible:ring-2 focus-visible:outline-none"
                  >
                    <Icon className="text-primary size-5" />
                    <span className="group-hover:text-primary text-sm font-medium transition-colors">
                      {category}
                    </span>
                  </Link>
                )
              })}
        </div>
      </section>

      <section aria-labelledby="featured-heading">
        <div className="mb-6 flex items-end justify-between gap-4">
          <h2 id="featured-heading" className="text-xl font-semibold tracking-tight sm:text-2xl">
            New arrivals
          </h2>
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

      <section className="grid gap-4 sm:grid-cols-3">
        {TRUST_POINTS.map(({ icon: Icon, title, body }) => (
          <div key={title} className="flex items-start gap-3 rounded-xl border p-5">
            <Icon className="text-primary mt-0.5 size-5 shrink-0" />
            <div>
              <h3 className="text-sm font-medium">{title}</h3>
              <p className="text-muted-foreground mt-1 text-sm">{body}</p>
            </div>
          </div>
        ))}
      </section>

      <NewsletterCta />
    </div>
  )
}

function Hero() {
  return (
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
  )
}

/**
 * Newsletter sign-up. There is no backend for this in the MVP — it just
 * acknowledges the address, which is noted here so nobody wires it to a
 * missing endpoint later.
 */
function NewsletterCta() {
  const { toast } = useToast()
  const [submitted, setSubmitted] = useState(false)

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    toast({
      title: 'Thanks — you are on the list',
      description: 'We only email when something genuinely new lands.',
      variant: 'success',
    })
  }

  return (
    <section className="bg-muted/40 rounded-2xl border px-6 py-12 sm:px-12">
      <div className="mx-auto max-w-xl text-center">
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
          New cells, restocks and build guides
        </h2>
        <p className="text-muted-foreground mt-2 text-sm">
          One email a month. No spam, unsubscribe any time.
        </p>

        <form onSubmit={onSubmit} className="mx-auto mt-6 flex max-w-md flex-col gap-3 sm:flex-row">
          <label htmlFor="newsletter-email" className="sr-only">
            Email address
          </label>
          <Input
            id="newsletter-email"
            name="email"
            type="email"
            required
            placeholder="you@example.com"
            className="bg-background"
          />
          <Button type="submit" disabled={submitted}>
            {submitted ? 'Subscribed' : 'Subscribe'}
          </Button>
        </form>
      </div>
    </section>
  )
}
