import { useState } from 'react'
import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Check, ChevronRight, Minus, PackageX, Plus, ShoppingCart } from 'lucide-react'
import { MAX_CART_QUANTITY, type Product } from '@store/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { ProductCard } from '@/components/ProductCard'
import { ProductGallery } from '@/components/ProductGallery'
import { EmptyState } from '@/components/EmptyState'
import { productQueries } from '@/lib/queries'
import { discountPercent, formatPrice } from '@/lib/format'
import { absoluteUrl, canonical, seo } from '@/lib/seo'
import { isApiError } from '@/lib/api-error'
import { useCart } from '@/hooks/use-cart'
import { useToast } from '@/hooks/use-toast'

/** Trims a description down to something sensible for a meta tag. */
function metaDescription(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length <= 155 ? clean : `${clean.slice(0, 152).trimEnd()}…`
}

/**
 * Schema.org Product, so search engines can show price and availability.
 * Prices in JSON-LD are decimal rupees, not paise — this is the one other
 * place besides `formatPrice` that converts.
 */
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
      price: (product.price / 100).toFixed(2),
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

    // Related products are not awaited: the page is useful without them.
    void context.queryClient.prefetchQuery(productQueries.related(params.slug, 4))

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
  const related = useQuery(productQueries.related(product.slug, 4))
  const { add, quantityOf } = useCart()
  const { toast } = useToast()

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

  return (
    <div className="flex flex-col gap-16">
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
              <p className="text-primary flex items-center gap-1.5 text-sm font-medium">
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
            <Button size="lg" className="flex-1" disabled={!product.inStock} onClick={addToCart}>
              <ShoppingCart className="size-4" />
              {product.inStock ? 'Add to cart' : 'Out of stock'}
            </Button>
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
          <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
            {related.data.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  )
}

function QuantityStepper({
  value,
  onChange,
  disabled,
}: {
  value: number
  onChange: (next: number) => void
  disabled?: boolean
}) {
  return (
    <div className="flex items-center gap-1 rounded-lg border p-1">
      <Button
        variant="ghost"
        size="icon"
        aria-label="Decrease quantity"
        disabled={disabled || value <= 1}
        onClick={() => onChange(value - 1)}
      >
        <Minus className="size-4" />
      </Button>
      <span aria-live="polite" className="w-10 text-center text-sm font-medium tabular-nums">
        {value}
      </span>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Increase quantity"
        disabled={disabled || value >= MAX_CART_QUANTITY}
        onClick={() => onChange(value + 1)}
      >
        <Plus className="size-4" />
      </Button>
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
