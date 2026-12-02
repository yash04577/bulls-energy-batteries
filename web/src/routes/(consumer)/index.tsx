import { useState, type FormEvent } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  BatteryCharging,
  CircuitBoard,
  Clock,
  ExternalLink,
  MapPin,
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
import { BUSINESS_HOURS, MAPS_EMBED_URL, MAPS_URL, STORE_ADDRESS } from '@/lib/contact'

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
                    className="group hover:border-primary/40 focus-visible:ring-ring bg-card flex h-28 flex-col justify-between rounded-xl border p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-2 focus-visible:outline-none"
                  >
                    <span className="bg-primary/10 text-primary flex size-9 items-center justify-center rounded-lg transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                      <Icon className="size-4.5" />
                    </span>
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
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
            {featured.data.map((product, i) => (
              <ProductCard key={product.id} product={product} priority={i < 4} />
            ))}
          </div>
        )}
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {TRUST_POINTS.map(({ icon: Icon, title, body }) => (
          <div
            key={title}
            className="bg-card flex items-start gap-4 rounded-xl border p-5 shadow-xs transition-shadow hover:shadow-md"
          >
            <span className="bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-full">
              <Icon className="size-5" />
            </span>
            <div>
              <h3 className="text-sm font-semibold">{title}</h3>
              <p className="text-muted-foreground mt-1 text-sm">{body}</p>
            </div>
          </div>
        ))}
      </section>

      <StoreLocation />

      {/* <NewsletterCta /> */}
    </div>
  )
}

function Hero() {
  return (
    <section className="bg-brand-ink text-brand-ink-foreground relative isolate overflow-hidden rounded-2xl px-6 py-16 text-center sm:px-12 sm:py-24">
      {/* Brand glow behind the headline — decorative, never read out. */}
      <div
        aria-hidden="true"
        className="bg-primary/25 pointer-events-none absolute -top-24 left-1/2 -z-10 size-[32rem] -translate-x-1/2 rounded-full blur-3xl"
      />

      <img
        src="/logo.png"
        alt=""
        width={96}
        height={96}
        className="ring-brand-gold/40 mx-auto mb-6 size-20 rounded-full object-cover shadow-lg ring-2 sm:size-24"
      />

      <p className="text-brand-gold text-sm font-semibold tracking-[0.18em] uppercase">
        Lithium cells &amp; pack parts
      </p>
      <h1 className="mx-auto mt-4 max-w-2xl text-4xl font-bold tracking-tight text-balance sm:text-5xl">
        Power your build with cells you can trust
      </h1>
      <p className="text-brand-ink-foreground/75 mx-auto mt-4 max-w-xl text-base text-pretty sm:text-lg">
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
        <Button
          asChild
          size="lg"
          variant="outline"
          className="border-brand-ink-foreground/25 hover:border-brand-ink-foreground/40 bg-transparent text-current hover:bg-white/10 hover:text-current"
        >
          <Link to="/support">Talk to us</Link>
        </Button>
      </div>
    </section>
  )
}

function StoreLocation() {
  return (
    <section aria-labelledby="store-heading" className="grid gap-6 sm:grid-cols-2 sm:items-center">
      <div>
        <h2 id="store-heading" className="text-xl font-semibold tracking-tight sm:text-2xl">
          Visit our store
        </h2>
        <div className="mt-4 flex items-start gap-3">
          <MapPin className="text-primary mt-0.5 size-4.5 shrink-0" />
          <p className="text-muted-foreground text-sm">{STORE_ADDRESS}</p>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <Clock className="text-primary size-4.5 shrink-0" />
          <p className="text-muted-foreground text-sm">{BUSINESS_HOURS}</p>
        </div>
        <Button asChild className="mt-5">
          <a href={MAPS_URL} target="_blank" rel="noreferrer noopener">
            Open in Maps
            <ExternalLink className="size-4" />
          </a>
        </Button>
      </div>

      <div className="overflow-hidden rounded-xl border">
        <iframe
          src={MAPS_EMBED_URL}
          title="Map showing the Bulls Energy store location"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          className="h-64 w-full sm:h-80"
          style={{ border: 0 }}
        />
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
