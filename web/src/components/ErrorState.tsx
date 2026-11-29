import { AlertTriangle, RotateCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { errorMessage } from '@/lib/api-error'

interface ErrorStateProps {
  title?: string
  /** The thrown value; turned into friendly copy via the error code. */
  error?: unknown
  onRetry?: () => void
}

/** Shown when a query fails. Always offers a way forward. */
export function ErrorState({ title = 'Something went wrong', error, onRetry }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-xl border px-6 py-16 text-center"
    >
      <div className="bg-destructive/10 text-destructive flex size-12 items-center justify-center rounded-full">
        <AlertTriangle className="size-6" />
      </div>
      <h2 className="mt-4 text-base font-medium">{title}</h2>
      <p className="text-muted-foreground mt-1 max-w-sm text-sm">{errorMessage(error)}</p>
      {onRetry ? (
        <Button variant="outline" className="mt-6" onClick={onRetry}>
          <RotateCw className="size-4" />
          Try again
        </Button>
      ) : null}
    </div>
  )
}
