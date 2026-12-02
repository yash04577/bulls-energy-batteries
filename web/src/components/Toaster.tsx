import { CheckCircle2, Info, X, XCircle } from 'lucide-react'
import { useToast, type ToastVariant } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'

const ICONS: Record<ToastVariant, typeof Info> = {
  default: Info,
  success: CheckCircle2,
  error: XCircle,
}

const ICON_STYLES: Record<ToastVariant, string> = {
  default: 'text-muted-foreground',
  success: 'text-success',
  error: 'text-destructive',
}

/**
 * Renders the toast stack. Mounted once in the root route.
 * `role="status"` + `aria-live` so screen readers announce them.
 */
export function Toaster() {
  const { toasts, dismiss } = useToast()

  if (toasts.length === 0) return null

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col gap-2 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-90"
    >
      {toasts.map((toast) => {
        const Icon = ICONS[toast.variant]
        return (
          <div
            key={toast.id}
            role="status"
            className="bg-popover text-popover-foreground pointer-events-auto flex items-start gap-3 rounded-xl border p-4 shadow-lg"
          >
            <Icon className={cn('mt-0.5 size-4 shrink-0', ICON_STYLES[toast.variant])} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{toast.title}</p>
              {toast.description ? (
                <p className="text-muted-foreground mt-1 text-sm">{toast.description}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss notification"
              className="text-muted-foreground hover:text-foreground focus-visible:ring-ring -m-1 rounded p-1 focus-visible:ring-2 focus-visible:outline-none"
            >
              <X className="size-4" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
