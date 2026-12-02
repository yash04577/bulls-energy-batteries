import { Link } from '@tanstack/react-router'
import { cn } from '@/lib/utils'

interface LogoProps {
  className?: string
  /** Hides the wordmark, leaving just the badge. */
  markOnly?: boolean
  size?: 'sm' | 'md' | 'lg'
}

const MARK_SIZES = {
  sm: 'size-8',
  md: 'size-9',
  lg: 'size-11',
} as const

const TEXT_SIZES = {
  sm: 'text-sm',
  md: 'text-base',
  lg: 'text-lg',
} as const

/**
 * Badge + wordmark, linking home. Used in the header, the footer and the
 * admin sidebar.
 *
 * The artwork is a circular gold badge on a near-black square, so it is
 * cropped to a circle — the square's corners are dead space and clipping them
 * lets the mark sit on any background.
 */
export function Logo({ className, markOnly = false, size = 'md' }: LogoProps) {
  return (
    <Link
      to="/"
      aria-label="Bulls Energy — home"
      className={cn(
        'focus-visible:ring-ring group flex shrink-0 items-center gap-2.5 rounded-lg font-semibold tracking-tight focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none',
        className,
      )}
    >
      <img
        src="/logo.png"
        alt=""
        width={96}
        height={96}
        className={cn(
          'ring-brand-gold/30 shrink-0 rounded-full object-cover shadow-sm ring-1 transition-transform duration-300 group-hover:scale-105',
          MARK_SIZES[size],
        )}
      />
      {markOnly ? (
        <span className="sr-only">Bulls Energy</span>
      ) : (
        <span className="flex flex-col leading-tight">
          <span className={cn('font-bold', TEXT_SIZES[size])}>Bulls Energy</span>
          <span className="text-muted-foreground text-[10px] font-medium tracking-[0.14em] uppercase">
            Lithium Power
          </span>
        </span>
      )}
    </Link>
  )
}
