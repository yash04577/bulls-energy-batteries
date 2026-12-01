import { useState } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { CreditCard, Loader2, Lock, ShoppingCart } from 'lucide-react'
import type { Address, AddressInput } from '@store/shared'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { AddressForm } from '@/components/AddressForm'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { ListSkeleton } from '@/components/Skeletons'
import { RequireAuth } from '@/components/RequireAuth'
import { useAuth } from '@/hooks/use-auth'
import { useCart, useCartLines } from '@/hooks/use-cart'
import { useToast } from '@/hooks/use-toast'
import { errorMessage, isApiError } from '@/lib/api-error'
import { formatPrice } from '@/lib/format'
import { seo } from '@/lib/seo'
import { authService, orderService, paymentService, type MockCheckoutOutcome } from '@/services'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/(consumer)/checkout/')({
  head: () => ({
    meta: [
      ...seo({ title: 'Checkout', description: 'Complete your order.' }),
      { name: 'robots', content: 'noindex' },
    ],
  }),
  component: () => (
    <RequireAuth>
      <CheckoutPage />
    </RequireAuth>
  ),
})

/** Where we are in the create-order → pay → verify sequence. */
type PayStage = 'idle' | 'creating' | 'paying' | 'verifying'

const STAGE_LABEL: Record<Exclude<PayStage, 'idle'>, string> = {
  creating: 'Creating your order…',
  paying: 'Waiting for payment…',
  verifying: 'Confirming payment…',
}

function CheckoutPage() {
  const { user, setUser } = useAuth()
  const navigate = useNavigate()
  const { toast } = useToast()
  const { items, clear } = useCart()
  const { lines, amount, unavailable, isLoading, isError } = useCartLines()

  const saved = user?.addresses ?? []
  const defaultAddress = saved.find((a) => a.isDefault) ?? saved[0]

  const [selectedId, setSelectedId] = useState<string | 'new'>(defaultAddress?.id ?? 'new')
  const [stage, setStage] = useState<PayStage>('idle')
  const [error, setError] = useState<string | null>(null)
  // Phase 1 only: lets the failure and cancel paths be exercised without
  // Razorpay. Replaced in Phase 3 by the real Checkout popup.
  const [outcome, setOutcome] = useState<MockCheckoutOutcome>('success')

  const busy = stage !== 'idle'

  async function pay(address: AddressInput, saveAddress: boolean) {
    if (busy || !user) return

    setError(null)
    try {
      setStage('creating')
      const handoff = await orderService.create({ items: [...items], address, saveAddress })

      // `POST /orders` saves the address to the profile but answers with the
      // order handoff, not the updated user — so refresh the cached user, or
      // the profile page keeps showing the old address list until a reload.
      if (saveAddress) {
        void authService
          .me()
          .then(setUser)
          .catch(() => {
            // A stale address list is not worth failing a payment over.
          })
      }

      setStage('paying')
      const signature = await paymentService.simulateCheckout(handoff, outcome)

      setStage('verifying')
      const result = await paymentService.verify(signature)

      if (result.status !== 'paid') {
        throw new Error('Your payment could not be confirmed.')
      }

      // Only clear once the order is actually paid, never before.
      clear()
      toast({ title: 'Payment successful', variant: 'success' })
      await navigate({
        to: '/orders/$id/confirmation',
        params: { id: result.orderId },
        replace: true,
      })
    } catch (caught) {
      // A dismissed popup is not a failure — the order is still payable.
      const cancelled = isApiError(caught) && caught.code === 'ORDER_NOT_PAYABLE'
      setError(
        cancelled
          ? 'Payment was cancelled. Your cart is untouched — you can try again.'
          : errorMessage(caught),
      )
      toast({
        title: cancelled ? 'Payment cancelled' : 'Payment failed',
        description: cancelled ? undefined : errorMessage(caught),
        variant: cancelled ? 'default' : 'error',
      })
    } finally {
      setStage('idle')
    }
  }

  function onSubmitNewAddress(values: AddressInput) {
    void pay(values, true)
  }

  function onPaySavedAddress() {
    const address = saved.find((a) => a.id === selectedId)
    if (!address) return
    void pay(toAddressInput(address), false)
  }

  if (isLoading) return <ListSkeleton rows={3} />
  if (isError) return <ErrorState title="We could not load your cart" />

  if (lines.length === 0) {
    return (
      <EmptyState
        icon={ShoppingCart}
        title="Your cart is empty"
        description="Add something to it before checking out."
        action={
          <Button asChild>
            <Link to="/products">Browse products</Link>
          </Button>
        }
      />
    )
  }

  if (unavailable.length > 0) {
    return (
      <EmptyState
        title="Some items are no longer available"
        description="Go back to your cart and remove them to continue."
        action={
          <Button asChild>
            <Link to="/cart">Back to cart</Link>
          </Button>
        }
      />
    )
  }

  const usingNewAddress = selectedId === 'new'

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Checkout</h1>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_20rem] lg:items-start">
        <section aria-labelledby="address-heading">
          <h2 id="address-heading" className="text-sm font-medium">
            Delivery address
          </h2>

          {saved.length > 0 ? (
            <div className="mt-4 flex flex-col gap-2">
              {saved.map((address) => (
                <AddressOption
                  key={address.id}
                  address={address}
                  selected={selectedId === address.id}
                  disabled={busy}
                  onSelect={() => setSelectedId(address.id)}
                />
              ))}

              <label
                className={cn(
                  'flex cursor-pointer items-center gap-3 rounded-xl border p-4 text-sm transition-colors',
                  usingNewAddress ? 'border-primary bg-muted/40' : 'hover:bg-muted/40',
                )}
              >
                <input
                  type="radio"
                  name="address"
                  className="accent-primary size-4"
                  checked={usingNewAddress}
                  disabled={busy}
                  onChange={() => setSelectedId('new')}
                />
                <span className="font-medium">Deliver to a new address</span>
              </label>
            </div>
          ) : null}

          {usingNewAddress ? (
            <div className={cn(saved.length > 0 && 'mt-6')}>
              {saved.length === 0 ? (
                <p className="text-muted-foreground mt-1 mb-4 text-sm">
                  We will save this to your profile for next time.
                </p>
              ) : null}
              <AddressForm
                id="checkout-address"
                onSubmit={onSubmitNewAddress}
                disabled={busy}
                {...(user?.name || user?.phone
                  ? {
                      defaultValues: {
                        ...(user.name ? { fullName: user.name } : {}),
                        ...(user.phone ? { phone: user.phone } : {}),
                      },
                    }
                  : {})}
              />
            </div>
          ) : null}
        </section>

        <aside className="rounded-xl border p-5 lg:sticky lg:top-24">
          <h2 className="text-sm font-medium">Order summary</h2>

          <ul className="mt-4 flex flex-col gap-3 text-sm">
            {lines.map((line) => (
              <li key={line.product.id} className="flex justify-between gap-3">
                <span className="min-w-0">
                  <span className="line-clamp-2">{line.product.name}</span>
                  <span className="text-muted-foreground text-xs">× {line.quantity}</span>
                </span>
                <span className="shrink-0 tabular-nums">{formatPrice(line.lineTotal)}</span>
              </li>
            ))}
          </ul>

          <Separator className="my-4" />

          <div className="flex items-baseline justify-between">
            <span className="font-medium">Total</span>
            <span className="text-lg font-semibold tabular-nums">{formatPrice(amount)}</span>
          </div>
          <p className="text-muted-foreground mt-1 text-xs">
            Inclusive of all taxes. Delivery is arranged after checkout.
          </p>

          {error ? (
            <p
              role="alert"
              className="bg-destructive/10 text-destructive mt-4 rounded-lg px-3 py-2 text-sm"
            >
              {error}
            </p>
          ) : null}

          {import.meta.env?.DEV ? (
            <OutcomePicker value={outcome} onChange={setOutcome} disabled={busy} />
          ) : null}

          <Button
            size="lg"
            className="mt-5 w-full"
            disabled={busy}
            // A new address must pass validation first, so that button submits
            // the form; a saved address can pay straight away.
            {...(usingNewAddress
              ? { type: 'submit' as const, form: 'checkout-address' }
              : { onClick: onPaySavedAddress })}
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <CreditCard className="size-4" />}
            {busy ? STAGE_LABEL[stage as Exclude<PayStage, 'idle'>] : `Pay ${formatPrice(amount)}`}
          </Button>

          <p className="text-muted-foreground mt-3 flex items-center justify-center gap-1.5 text-xs">
            <Lock className="size-3" />
            Payments are processed by Razorpay
          </p>

          <Button asChild variant="ghost" size="sm" className="mt-2 w-full" disabled={busy}>
            <Link to="/cart">Back to cart</Link>
          </Button>
        </aside>
      </div>
    </div>
  )
}

function AddressOption({
  address,
  selected,
  disabled,
  onSelect,
}: {
  address: Address
  selected: boolean
  disabled: boolean
  onSelect: () => void
}) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-start gap-3 rounded-xl border p-4 text-sm transition-colors',
        selected ? 'border-primary bg-muted/40' : 'hover:bg-muted/40',
      )}
    >
      <input
        type="radio"
        name="address"
        className="accent-primary mt-0.5 size-4"
        checked={selected}
        disabled={disabled}
        onChange={onSelect}
      />
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-2 font-medium">
          {address.fullName}
          {address.label ? (
            <span className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 text-xs font-normal">
              {address.label}
            </span>
          ) : null}
        </span>
        <span className="text-muted-foreground mt-1 block">
          {[address.line1, address.line2, address.city, address.state, address.pincode]
            .filter(Boolean)
            .join(', ')}
        </span>
        <span className="text-muted-foreground mt-0.5 block">{address.phone}</span>
      </span>
    </label>
  )
}

/** Dev-only control so the failure and cancel branches are clickable. */
function OutcomePicker({
  value,
  onChange,
  disabled,
}: {
  value: MockCheckoutOutcome
  onChange: (next: MockCheckoutOutcome) => void
  disabled: boolean
}) {
  const options: MockCheckoutOutcome[] = ['success', 'failure', 'dismiss']

  return (
    <div className="border-muted mt-5 rounded-lg border border-dashed p-3">
      <Label className="text-muted-foreground text-xs">Simulate payment (dev only)</Label>
      <div className="mt-2 flex gap-1">
        {options.map((option) => (
          <Button
            key={option}
            type="button"
            size="sm"
            variant={value === option ? 'secondary' : 'ghost'}
            className="h-7 flex-1 text-xs capitalize"
            disabled={disabled}
            onClick={() => onChange(option)}
          >
            {option}
          </Button>
        ))}
      </div>
    </div>
  )
}

/** Drops the fields an order snapshot must not carry (`id`, `isDefault`). */
function toAddressInput(address: Address): AddressInput {
  const { id: _id, isDefault: _isDefault, ...rest } = address
  return rest
}
