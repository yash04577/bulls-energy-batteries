import { useRef, useState } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { CreditCard, Loader2, Lock, ShoppingCart } from 'lucide-react'
import type { Address, AddressInput } from '@store/shared'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { AddressForm } from '@/components/AddressForm'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { ListSkeleton } from '@/components/Skeletons'
import { OrderTotals } from '@/components/OrderTotals'
import { RequireAuth } from '@/components/RequireAuth'
import { useAuth } from '@/hooks/use-auth'
import { useCart, useCartLines } from '@/hooks/use-cart'
import { useToast } from '@/hooks/use-toast'
import { errorMessage, isApiError } from '@/lib/api-error'
import { CheckoutDismissedError } from '@/lib/razorpay'
import { markOrderPlaced } from '@/lib/checkout-session'
import { formatPrice } from '@/lib/format'
import { seo } from '@/lib/seo'
import { authService, orderService, paymentService } from '@/services'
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

/** Razorpay wants a 10-digit contact; the address always has one. */
function prefillFor(
  user: { name: string; email: string; phone?: string | undefined } | null,
  address: AddressInput,
) {
  return {
    name: user?.name ?? address.fullName,
    email: user?.email,
    contact: user?.phone ?? address.phone,
  }
}

function CheckoutPage() {
  const { user, setUser } = useAuth()
  const navigate = useNavigate()
  const { toast } = useToast()
  const { items } = useCart()
  const saved = user?.addresses ?? []
  const defaultAddress = saved.find((a) => a.isDefault) ?? saved[0]

  const [selectedId, setSelectedId] = useState<string | 'new'>(defaultAddress?.id ?? 'new')

  /**
   * Which state the goods go to, when we know it.
   *
   * It decides whether the order is taxed as CGST+SGST or as IGST. A saved
   * address tells us straight away; an address still being typed into the
   * form does not, so the summary shows a single "GST" line until the order
   * is placed. The **total** is the same either way, so nothing the customer
   * is deciding on changes when the split firms up.
   */
  const placeOfSupplyState =
    selectedId === 'new' ? undefined : saved.find((a) => a.id === selectedId)?.state

  const { lines, tax, amount, unavailable, isLoading, isError } = useCartLines(
    placeOfSupplyState === undefined ? {} : { placeOfSupplyState },
  )
  const [stage, setStage] = useState<PayStage>('idle')
  const [error, setError] = useState<string | null>(null)

  /*
   * The order this page has already created. If the customer closes Checkout
   * or their card is declined, the order is still there and still payable, so
   * the next attempt reopens *that* one instead of placing a second.
   */
  const pendingOrderId = useRef<string | null>(null)

  /*
   * `stage` drives the UI, but reading it to decide whether a click is a
   * duplicate is a render behind. This ref flips synchronously, so two fast
   * clicks cannot both get as far as creating an order.
   */
  const inFlight = useRef(false)

  const busy = stage !== 'idle'

  /**
   * Returns the Razorpay handoff to pay with: the order this page already
   * created if there is one, otherwise a brand new order.
   *
   * Resuming matters. A customer who closes Checkout leaves a `pending` order
   * behind; creating another on their next click would charge the right
   * amount but strand the first one forever.
   */
  async function handoffFor(address: AddressInput, saveAddress: boolean) {
    const existing = pendingOrderId.current
    if (existing) {
      try {
        return await orderService.getPaymentHandoff(existing)
      } catch (caught) {
        // The order moved on under us — paid by the webhook, or cancelled.
        // Fall through and place a new one.
        if (!isApiError(caught) || caught.code !== 'ORDER_NOT_PAYABLE') throw caught
        pendingOrderId.current = null
      }
    }

    const handoff = await orderService.create({ items: [...items], address, saveAddress })
    pendingOrderId.current = handoff.orderId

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

    return handoff
  }

  async function pay(address: AddressInput, saveAddress: boolean) {
    if (inFlight.current || !user) return
    inFlight.current = true

    setError(null)
    try {
      setStage('creating')
      const handoff = await handoffFor(address, saveAddress)

      setStage('paying')
      const signature = await paymentService.openCheckout(handoff, prefillFor(user, address))

      /*
       * From here the money has moved, so nothing below may throw its way back
       * to "payment failed". The confirmation page owns the rest: it polls
       * until the order leaves `pending` and clears the cart once it reads
       * `paid`.
       */
      markOrderPlaced(handoff.orderId)

      setStage('verifying')
      try {
        await paymentService.verify(signature)
      } catch {
        // The fast path failed, which is survivable: the webhook is the
        // source of truth and completes the order on its own. The
        // confirmation page will wait for it.
      }

      await navigate({
        to: '/orders/$id/confirmation',
        params: { id: handoff.orderId },
        replace: true,
      })
    } catch (caught) {
      // Closing the modal is not a failure — the order is untouched and the
      // next attempt picks it straight back up.
      const cancelled = caught instanceof CheckoutDismissedError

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
      inFlight.current = false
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

          <OrderTotals
            tax={tax}
            amount={amount}
            compact
            splitTax={placeOfSupplyState !== undefined}
          />

          {error ? (
            <p
              role="alert"
              className="bg-destructive/10 text-destructive mt-4 rounded-lg px-3 py-2 text-sm"
            >
              {error}
            </p>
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

/** Drops the fields an order snapshot must not carry (`id`, `isDefault`). */
function toAddressInput(address: Address): AddressInput {
  const { id: _id, isDefault: _isDefault, ...rest } = address
  return rest
}
