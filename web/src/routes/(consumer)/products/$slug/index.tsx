import { useState } from 'react'
import { Link, createFileRoute, notFound, useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Check, ChevronRight, CreditCard, PackageX, ShoppingCart } from 'lucide-react'
import type { Product } from '@store/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { ProductCard } from '@/components/ProductCard'
import { ProductGallery } from '@/components/ProductGallery'
import { QuantityStepper } from '@/components/QuantityStepper'
import { EmptyState } from '@/components/EmptyState'
import { productQueries } from '@/lib/queries'
import { discountPercent, formatPrice, priceToDecimalString } from '@/lib/format'
import { absoluteUrl, canonical, seo } from '@/lib/seo'
import { isApiError } from '@/lib/api-error'
import { useCart } from '@/hooks/use-cart'
import { useToast } from '@/hooks/use-toast'

/** Trims a description down to something sensible for a meta tag. */
function metaDescription(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length <= 155 ? clean : `${clean.slice(0, 152).trimEnd()}…`
}

/** Schema.org Product, so search engines can show price and availability. */
function productJsonLd(product: Product) {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: metaDescription(product.description),
    sku: product.id,
    category: product.category,
    ...(product.images.length > 0 ? { image: product.images.map((i) => i.url) } : {}),
    offers: {
      '@type': 'Offer',
      url: absoluteUrl(`/products/${product.slug}`),
      priceCurrency: 'INR',
      // JSON-LD wants plain decimal rupees, not a formatted string.
      price: priceToDecimalString(product.price),
      availability: product.inStock
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
    },
  })
}

export const Route = createFileRoute('/(consumer)/products/$slug/')({
  loader: async ({ context, params }) => {
    let product: Product
    try {
      product = await context.queryClient.ensureQueryData(productQueries.bySlug(params.slug))
    } catch (error) {
      // An unknown or inactive slug is a 404, not an error page.
      if (isApiError(error) && error.status === 404) throw notFound()
      throw error
    }

    /*
     * Related products are deliberately *not* prefetched here.
     *
     * Fetching them without awaiting made SSR nondeterministic: against mocks
     * the request never finished in time, but the real API sometimes resolves
     * before the HTML is rendered and sometimes before only the cache is
     * dehydrated. The two disagree and React reports a hydration mismatch on
     * the related rail. Awaiting instead would be deterministic but doubles
     * the page's server latency for a rail below the fold, so the component
     * fetches it on the client.
     */
    return { product }
  },
  head: ({ loaderData }) => {
    const product = loaderData?.product
    if (!product) return {}

    return {
      meta: seo({
        title: product.name,
        description: metaDescription(product.description),
        path: `/products/${product.slug}`,
        type: 'product',
        ...(product.images[0] ? { image: product.images[0].url } : {}),
      }),
      links: canonical(`/products/${product.slug}`),
      scripts: [{ type: 'application/ld+json', children: productJsonLd(product) }],
    }
  },
  notFoundComponent: ProductNotFound,
  component: ProductDetailPage,
})

function ProductDetailPage() {
  const { product } = Route.useLoaderData()
  const related = useQuery(productQueries.related(product.slug, 4, product.category))
  const { add, quantityOf } = useCart()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [quantity, setQuantity] = useState(1)
  const inCart = quantityOf(product.id)
  const saving = discountPercent(product.price, product.compareAtPrice)

  function addToCart() {
    add(product.id, quantity)
    toast({
      title: `Added to cart`,
      description: `${quantity} × ${product.name}`,
      variant: 'success',
    })
  }

  function buyNow() {
    add(product.id, quantity)
    navigate({ to: '/checkout' })
  }

  return (
    <div className="flex flex-col gap-16 pb-28 md:pb-0">
      <nav
        aria-label="Breadcrumb"
        className="text-muted-foreground -mb-4 flex items-center text-sm"
      >
        <Link to="/products" className="hover:text-foreground transition-colors">
          Products
        </Link>
        <ChevronRight className="mx-1 size-4" />
        <Link
          to="/products"
          search={{ category: product.category }}
          className="hover:text-foreground transition-colors"
        >
          {product.category}
        </Link>
      </nav>

      <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
        <ProductGallery images={product.images} name={product.name} />

        <div>
          <p className="text-muted-foreground text-sm">{product.category}</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-balance">
            {product.name}
          </h1>

          <div className="mt-5 flex flex-wrap items-baseline gap-3">
            <span className="text-3xl font-semibold">{formatPrice(product.price)}</span>
            {product.compareAtPrice ? (
              <span className="text-muted-foreground text-lg line-through">
                {formatPrice(product.compareAtPrice)}
              </span>
            ) : null}
            {saving ? <Badge>{saving}% off</Badge> : null}
          </div>

          <p className="text-muted-foreground mt-1 text-xs">Inclusive of all taxes.</p>

          <div className="mt-5">
            {product.inStock ? (
              <p className="text-success flex items-center gap-1.5 text-sm font-medium">
                <Check className="size-4" />
                In stock
              </p>
            ) : (
              <p className="text-muted-foreground flex items-center gap-1.5 text-sm font-medium">
                <PackageX className="size-4" />
                Out of stock
              </p>
            )}
          </div>

          <Separator className="my-6" />

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <QuantityStepper value={quantity} onChange={setQuantity} disabled={!product.inStock} />
            <div className="hidden gap-3 md:flex md:flex-1">
              <Button
                size="lg"
                variant="outline"
                className="flex-1"
                disabled={!product.inStock}
                onClick={addToCart}
              >
                <ShoppingCart className="size-4" />
                {product.inStock ? 'Add to cart' : 'Out of stock'}
              </Button>
              <Button size="lg" className="flex-1" disabled={!product.inStock} onClick={buyNow}>
                <CreditCard className="size-4" />
                Buy now
              </Button>
            </div>
          </div>

          {inCart > 0 ? (
            <p className="text-muted-foreground mt-3 text-sm">
              {inCart} already in your{' '}
              <Link to="/cart" className="text-primary font-medium hover:underline">
                cart
              </Link>
              .
            </p>
          ) : null}

          <Separator className="my-6" />

          <div>
            <h2 className="text-sm font-medium">Description</h2>
            <p className="text-muted-foreground mt-2 text-sm leading-relaxed whitespace-pre-line">
              {product.description}
            </p>
          </div>
        </div>
      </div>

      {related.data && related.data.length > 0 ? (
        <section aria-labelledby="related-heading">
          <h2 id="related-heading" className="text-xl font-semibold tracking-tight">
            More in {product.category}
          </h2>
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
            {related.data.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      ) : null}

      {/* Mobile-only: the inline buttons above are hidden below md, so these
          are the only way to buy on a phone. Fixed to the viewport, not the
          page, so they stay reachable while scrolling the description and
          related rail. */}
      <div
        className="bg-background/95 supports-backdrop-filter:bg-background/80 fixed inset-x-0 bottom-0 z-40 flex gap-3 border-t px-4 pt-3 backdrop-blur md:hidden"
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      >
        {product.inStock ? (
          <>
            <Button size="lg" variant="outline" className="flex-1" onClick={addToCart}>
              <ShoppingCart className="size-4" />
              Add to cart
            </Button>
            <Button size="lg" className="flex-1" onClick={buyNow}>
              <CreditCard className="size-4" />
              Buy now
            </Button>
          </>
        ) : (
          <Button size="lg" className="flex-1" disabled>
            <PackageX className="size-4" />
            Out of stock
          </Button>
        )}
      </div>
    </div>
  )
}

function ProductNotFound() {
  return (
    <EmptyState
      icon={PackageX}
      title="We could not find that product"
      description="It may have been delisted, or the link might be wrong."
      action={
        <Button asChild>
          <Link to="/products">Browse all products</Link>
        </Button>
      }
    />
  )
}
