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

/**
 * `success` is green, `destructive` red. The brand accent is itself red, so
 * states worth celebrating must not use `default` — a red "Paid" badge reads
 * as a failed one.
 */
const VARIANTS: Record<OrderStatus, 'success' | 'secondary' | 'outline' | 'destructive'> = {
  pending: 'outline',
  paid: 'success',
  shipped: 'success',
  delivered: 'success',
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
