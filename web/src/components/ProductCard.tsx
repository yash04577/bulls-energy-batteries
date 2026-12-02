import { Link } from '@tanstack/react-router'
import type { Product } from '@store/shared'
import { Badge } from '@/components/ui/badge'
import { discountPercent, formatPrice } from '@/lib/format'
import { cn } from '@/lib/utils'

interface ProductCardProps {
  product: Product
  className?: string
  /** Eager-load the first few images above the fold; lazy-load the rest. */
  priority?: boolean
}

export function ProductCard({ product, className, priority = false }: ProductCardProps) {
  const image = product.images[0]
  const saving = discountPercent(product.price, product.compareAtPrice)

  return (
    <article
      className={cn(
        'group bg-card flex flex-col overflow-hidden rounded-xl border shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-lg',
        className,
      )}
    >
      <Link
        to="/products/$slug"
        params={{ slug: product.slug }}
        className="focus-visible:ring-ring flex flex-col rounded-xl focus-visible:ring-2 focus-visible:ring-inset focus-visible:outline-none"
      >
        <div className="bg-muted relative aspect-square overflow-hidden">
          {image ? (
            <img
              src={image.url}
              alt={image.alt ?? product.name}
              loading={priority ? 'eager' : 'lazy'}
              width={800}
              height={800}
              className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : null}

          {!product.inStock ? (
            <div className="absolute inset-0 flex items-center justify-center bg-black/55">
              <Badge variant="secondary">Out of stock</Badge>
            </div>
          ) : saving ? (
            <Badge className="absolute top-2 left-2 shadow-sm">{saving}% off</Badge>
          ) : null}
        </div>

        <div className="flex flex-col gap-1 px-3 pt-3">
          <p className="text-muted-foreground text-xs tracking-wide uppercase">
            {product.category}
          </p>
          <h3 className="group-hover:text-primary line-clamp-2 text-sm font-medium transition-colors">
            {product.name}
          </h3>
        </div>
      </Link>

      <div className="mt-auto flex items-baseline gap-2 px-3 pt-2 pb-3">
        <span className="text-base font-bold">{formatPrice(product.price)}</span>
        {product.compareAtPrice ? (
          <span className="text-muted-foreground text-sm line-through">
            {formatPrice(product.compareAtPrice)}
          </span>
        ) : null}
      </div>
    </article>
  )
}
