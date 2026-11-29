import type { OrderStatus } from '@store/shared'
import { Badge } from '@/components/ui/badge'

const LABELS: Record<OrderStatus, string> = {
  pending: 'Payment pending',
  paid: 'Paid',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  failed: 'Payment failed',
  refunded: 'Refunded',
}

/** `default` is the brand accent, so only the states worth celebrating use it. */
const VARIANTS: Record<OrderStatus, 'default' | 'secondary' | 'outline' | 'destructive'> = {
  pending: 'outline',
  paid: 'default',
  shipped: 'default',
  delivered: 'default',
  cancelled: 'secondary',
  failed: 'destructive',
  refunded: 'secondary',
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge variant={VARIANTS[status]}>{LABELS[status]}</Badge>
}

export function orderStatusLabel(status: OrderStatus): string {
  return LABELS[status]
}
