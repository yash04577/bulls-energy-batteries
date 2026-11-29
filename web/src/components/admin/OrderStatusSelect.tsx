import { ADMIN_ORDER_STATUS_TRANSITIONS, type AdminOrder, type OrderStatus } from '@store/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { orderStatusLabel } from '@/components/OrderStatusBadge'
import { useToast } from '@/hooks/use-toast'
import { adminService } from '@/services'
import { errorMessage } from '@/lib/api-error'

/**
 * Moves one order forward.
 *
 * The options come from `ADMIN_ORDER_STATUS_TRANSITIONS` in `@store/shared` —
 * the same map the API validates against — so the dropdown can never offer a
 * move the server would reject. A terminal status renders as plain text
 * instead of an empty dropdown.
 */
export function OrderStatusSelect({
  order,
  size = 'sm',
}: {
  order: AdminOrder
  size?: 'sm' | 'default'
}) {
  const queryClient = useQueryClient()
  const { toast } = useToast()

  const allowed = ADMIN_ORDER_STATUS_TRANSITIONS[order.status] as readonly OrderStatus[]

  const update = useMutation({
    mutationFn: (status: OrderStatus) => adminService.updateOrderStatus(order.id, { status }),
    onSuccess: async (updated) => {
      toast({
        title: `Order marked ${orderStatusLabel(updated.status).toLowerCase()}`,
        variant: 'success',
      })
      await queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] })
      // The customer's own views of this order are stale now too.
      await queryClient.invalidateQueries({ queryKey: ['orders'] })
    },
    onError: (error) =>
      toast({
        title: 'Could not update status',
        description: errorMessage(error),
        variant: 'error',
      }),
  })

  if (allowed.length === 0) {
    return (
      <span className="text-muted-foreground text-sm">
        {orderStatusLabel(order.status)} · final
      </span>
    )
  }

  return (
    <div className="flex items-center gap-2">
      <Select
        value={order.status}
        disabled={update.isPending}
        onValueChange={(value) => update.mutate(value as OrderStatus)}
      >
        <SelectTrigger
          size={size}
          className="w-44"
          aria-label={`Change status of order ${order.id}`}
        >
          <SelectValue>{orderStatusLabel(order.status)}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {/* The current status is listed but not selectable again. */}
          <SelectItem value={order.status} disabled>
            {orderStatusLabel(order.status)} (current)
          </SelectItem>
          {allowed.map((status) => (
            <SelectItem key={status} value={status}>
              Move to {orderStatusLabel(status).toLowerCase()}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {update.isPending ? <Loader2 className="text-muted-foreground size-4 animate-spin" /> : null}
    </div>
  )
}
