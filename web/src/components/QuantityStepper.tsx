import { Minus, Plus } from 'lucide-react'
import { MAX_CART_QUANTITY } from '@store/shared'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/** Shared by the product page and each cart line. */
export function QuantityStepper({
  value,
  onChange,
  disabled,
  size = 'default',
  label = 'quantity',
}: {
  value: number
  onChange: (next: number) => void
  disabled?: boolean
  size?: 'default' | 'sm'
  /** Included in the aria-labels, so multiple steppers on a page stay distinct. */
  label?: string
}) {
  const buttonSize = size === 'sm' ? 'icon-sm' : 'icon'

  return (
    <div
      className={cn(
        'flex w-fit items-center gap-1 rounded-lg border',
        size === 'sm' ? 'p-0.5' : 'p-1',
      )}
    >
      <Button
        type="button"
        variant="ghost"
        size={buttonSize}
        aria-label={`Decrease ${label}`}
        disabled={disabled || value <= 1}
        onClick={() => onChange(value - 1)}
      >
        <Minus className="size-4" />
      </Button>
      <span
        aria-live="polite"
        className={cn(
          'text-center text-sm font-medium tabular-nums',
          size === 'sm' ? 'w-7' : 'w-10',
        )}
      >
        {value}
      </span>
      <Button
        type="button"
        variant="ghost"
        size={buttonSize}
        aria-label={`Increase ${label}`}
        disabled={disabled || value >= MAX_CART_QUANTITY}
        onClick={() => onChange(value + 1)}
      >
        <Plus className="size-4" />
      </Button>
    </div>
  )
}
