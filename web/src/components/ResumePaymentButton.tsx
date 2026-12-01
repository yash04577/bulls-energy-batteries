import { useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { CreditCard, Loader2 } from 'lucide-react'
import type { Order } from '@store/shared'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { errorMessage } from '@/lib/api-error'
import { formatPrice } from '@/lib/format'
import { CheckoutDismissedError } from '@/lib/razorpay'
import { markOrderPlaced } from '@/lib/checkout-session'
import { orderService, paymentService } from '@/services'

/**
 * Pays for an order that was placed but never completed.
 *
 * Reloading the checkout page loses the in-memory handle on a `pending`
 * order, which would otherwise leave it unpayable forever. This reopens
 * Checkout against the same Razorpay order via `GET /orders/:id/payment`, so
 * the customer finishes the order they already placed instead of creating a
 * second one.
 */
export function ResumePaymentButton({ order }: { order: Order }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { toast } = useToast()

  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)

  async function resume() {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(true)

    try {
      const handoff = await orderService.getPaymentHandoff(order.id)

      const signature = await paymentService.openCheckout(handoff, {
        name: user?.name ?? order.address.fullName,
        email: user?.email,
        contact: user?.phone ?? order.address.phone,
      })

      markOrderPlaced(order.id)

      try {
        await paymentService.verify(signature)
      } catch {
        // The webhook is the source of truth and finishes the order on its
        // own; the confirmation page waits for it.
      }

      await queryClient.invalidateQueries({ queryKey: ['orders'] })
      await navigate({ to: '/orders/$id/confirmation', params: { id: order.id } })
    } catch (caught) {
      if (caught instanceof CheckoutDismissedError) {
        toast({ title: 'Payment cancelled' })
      } else {
        toast({
          title: 'Payment failed',
          description: errorMessage(caught),
          variant: 'error',
        })
      }
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  return (
    <Button onClick={() => void resume()} disabled={busy}>
      {busy ? <Loader2 className="size-4 animate-spin" /> : <CreditCard className="size-4" />}
      {busy ? 'Opening payment…' : `Pay ${formatPrice(order.amount)}`}
    </Button>
  )
}
