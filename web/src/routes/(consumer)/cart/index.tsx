import { Link, createFileRoute } from '@tanstack/react-router'
import { AlertTriangle, ShoppingCart, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { ListSkeleton } from '@/components/Skeletons'
import { QuantityStepper } from '@/components/QuantityStepper'
import { useCart, useCartLines, type CartLine } from '@/hooks/use-cart'
import { formatPrice } from '@/lib/format'
import { seo } from '@/lib/seo'

export const Route = createFileRoute('/(consumer)/cart/')({
  head: () => ({
    meta: [
      ...seo({ title: 'Your cart', description: 'Review the items in your cart.' }),
      // A personal page; nothing for a crawler here.
      { name: 'robots', content: 'noindex' },
    ],
  }),
  component: CartPage,
})

function CartPage() {
  const { update, remove } = useCart()
  const { lines, missing, amount, unavailable, isLoading, isError } = useCartLines()

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl">
        <h1 className="mb-6 text-2xl font-semibold tracking-tight sm:text-3xl">Your cart</h1>
        <ListSkeleton rows={3} />
      </div>
    )
  }

  if (isError) {
    return (
      <div className="mx-auto max-w-4xl">
        <h1 className="mb-6 text-2xl font-semibold tracking-tight sm:text-3xl">Your cart</h1>
        <ErrorState title="We could not load your cart" />
      </div>
    )
  }

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-4xl">
        <h1 className="mb-6 text-2xl font-semibold tracking-tight sm:text-3xl">Your cart</h1>
        <EmptyState
          icon={ShoppingCart}
          title="Your cart is empty"
          description="Once you add cells, packs or chargers they will show up here."
          action={
            <Button asChild>
              <Link to="/products">Browse products</Link>
            </Button>
          }
        />
      </div>
    )
  }

  const itemCount = lines.reduce((sum, line) => sum + line.quantity, 0)

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Your cart</h1>
      <p className="text-muted-foreground mt-1 text-sm">
        {itemCount} {itemCount === 1 ? 'item' : 'items'}
      </p>

      {missing.length > 0 ? (
        <Notice>
          {missing.length} {missing.length === 1 ? 'item is' : 'items are'} no longer available and
          {missing.length === 1 ? ' has' : ' have'} been left out of your total.
          <Button
            variant="link"
            className="h-auto p-0 text-sm"
            onClick={() => missing.forEach(remove)}
          >
            Remove {missing.length === 1 ? 'it' : 'them'}
          </Button>
        </Notice>
      ) : null}

      {unavailable.length > 0 ? (
        <Notice>
          {unavailable.length === 1 ? 'An item is' : 'Some items are'} out of stock. Remove{' '}
          {unavailable.length === 1 ? 'it' : 'them'} to continue to checkout.
        </Notice>
      ) : null}

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_20rem] lg:items-start">
        <ul className="flex flex-col divide-y rounded-xl border">
          {lines.map((line) => (
            <CartRow
              key={line.product.id}
              line={line}
              onQuantityChange={(quantity) => update(line.product.id, quantity)}
              onRemove={() => remove(line.product.id)}
            />
          ))}
        </ul>

        <OrderSummary amount={amount} itemCount={itemCount} blocked={unavailable.length > 0} />
      </div>
    </div>
  )
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="status"
      className="bg-muted mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-4 py-3 text-sm"
    >
      <AlertTriangle className="size-4 shrink-0" />
      {children}
    </div>
  )
}

function CartRow({
  line,
  onQuantityChange,
  onRemove,
}: {
  line: CartLine
  onQuantityChange: (quantity: number) => void
  onRemove: () => void
}) {
  const { product, quantity, lineTotal } = line
  const image = product.images[0]
  const available = product.isActive && product.inStock

  return (
    <li className="flex gap-4 p-4">
      <Link
        to="/products/$slug"
        params={{ slug: product.slug }}
        className="bg-muted size-20 shrink-0 overflow-hidden rounded-lg sm:size-24"
      >
        {image ? (
          <img
            src={image.url}
            alt={image.alt ?? product.name}
            width={200}
            height={200}
            loading="lazy"
            className="size-full object-cover"
          />
        ) : null}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div className="min-w-0">
          <Link
            to="/products/$slug"
            params={{ slug: product.slug }}
            className="hover:text-primary text-sm font-medium transition-colors"
          >
            {product.name}
          </Link>
          <p className="text-muted-foreground mt-0.5 text-xs">{product.category}</p>
          <p className="mt-1 text-sm">{formatPrice(product.price)} each</p>
          {!available ? (
            <p className="text-destructive mt-1 text-xs font-medium">
              {product.isActive ? 'Out of stock' : 'No longer available'}
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
          <QuantityStepper
            value={quantity}
            onChange={onQuantityChange}
            size="sm"
            label={`quantity of ${product.name}`}
          />
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold tabular-nums">{formatPrice(lineTotal)}</span>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onRemove}
              aria-label={`Remove ${product.name} from cart`}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        </div>
      </div>
    </li>
  )
}

function OrderSummary({
  amount,
  itemCount,
  blocked,
}: {
  amount: number
  itemCount: number
  blocked: boolean
}) {
  return (
    <aside className="rounded-xl border p-5 lg:sticky lg:top-24">
      <h2 className="text-sm font-medium">Order summary</h2>

      <dl className="mt-4 flex flex-col gap-2 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Items ({itemCount})</dt>
          <dd className="tabular-nums">{formatPrice(amount)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Delivery</dt>
          <dd className="text-muted-foreground">Arranged after checkout</dd>
        </div>
      </dl>

      <Separator className="my-4" />

      <div className="flex items-baseline justify-between">
        <span className="font-medium">Total</span>
        <span className="text-lg font-semibold tabular-nums">{formatPrice(amount)}</span>
      </div>
      <p className="text-muted-foreground mt-1 text-xs">Inclusive of all taxes.</p>

      <Button asChild={!blocked} size="lg" className="mt-5 w-full" disabled={blocked}>
        {blocked ? <span>Remove unavailable items</span> : <Link to="/checkout">Checkout</Link>}
      </Button>

      <Button asChild variant="ghost" size="sm" className="mt-2 w-full">
        <Link to="/products">Continue shopping</Link>
      </Button>
    </aside>
  )
}
