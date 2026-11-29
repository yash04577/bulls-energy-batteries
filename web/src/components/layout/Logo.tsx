import { Link } from '@tanstack/react-router'
import { BatteryCharging } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Wordmark + link home. Used in the header, the footer and the admin sidebar. */
export function Logo({ className }: { className?: string }) {
  return (
    <Link
      to="/"
      className={cn(
        'focus-visible:ring-ring flex shrink-0 items-center gap-2 rounded-lg font-semibold tracking-tight focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none',
        className,
      )}
    >
      <span className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-lg">
        <BatteryCharging className="size-4.5" />
      </span>
      <span className="text-base">Bulls Energy</span>
    </Link>
  )
}
