import { cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

/**
 * One labelled form control with its error or hint.
 *
 * Wires up the accessibility that is easy to forget by hand: the label points
 * at the control, the control points back at its error or hint through
 * `aria-describedby`, and an invalid control is marked `aria-invalid`.
 */
export function FormField({
  label,
  name,
  error,
  hint,
  optional,
  className,
  children,
}: {
  label: string
  name: string
  error?: string | undefined
  hint?: ReactNode
  optional?: boolean
  className?: string
  children: ReactNode
}) {
  const errorId = `${name}-error`
  const hintId = `${name}-hint`
  const describedBy = error ? errorId : hint ? hintId : undefined

  const control =
    isValidElement(children) && describedBy
      ? cloneElement(children as ReactElement<Record<string, unknown>>, {
          'aria-describedby': describedBy,
          ...(error ? { 'aria-invalid': true } : {}),
        })
      : children

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label htmlFor={name}>
        {label}
        {optional ? <span className="text-muted-foreground font-normal"> (optional)</span> : null}
      </Label>

      {control}

      {error ? (
        <p id={errorId} role="alert" className="text-destructive text-xs">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-muted-foreground text-xs">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

/** Form-level error banner, for failures that are not tied to one field. */
export function FormError({ children }: { children: ReactNode }) {
  if (!children) return null
  return (
    <p role="alert" className="bg-destructive/10 text-destructive rounded-lg px-3 py-2 text-sm">
      {children}
    </p>
  )
}

/** Form-level success banner. */
export function FormSuccess({ children }: { children: ReactNode }) {
  if (!children) return null
  return (
    <p role="status" className="bg-primary/10 text-primary rounded-lg px-3 py-2 text-sm">
      {children}
    </p>
  )
}
