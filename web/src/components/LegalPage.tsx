import type { ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'

/**
 * Shared chrome for the policy pages.
 *
 * Razorpay reviews Terms, Privacy, Refund/Cancellation, Shipping and Contact
 * before activating live mode, so these pages must exist and must describe how
 * this business actually operates. The placeholder text below is a starting
 * point written for *this* store — it still has to be replaced with real,
 * reviewed copy before going live, which is what the banner is for.
 */
export function LegalPage({
  title,
  updated = 'Not yet published',
  /** Pass custom text, or `false` on a page whose content is already real. */
  notice,
  children,
}: {
  title: string
  updated?: string
  notice?: ReactNode | false
  children: ReactNode
}) {
  return (
    <div className="mx-auto max-w-3xl">
      {notice === false ? null : (
        <div
          role="note"
          className="border-destructive/30 bg-destructive/5 text-destructive mb-8 flex items-start gap-3 rounded-xl border px-4 py-3 text-sm"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <p>
            {notice ?? (
              <>
                <strong>TODO: replace with real policy.</strong> This is placeholder text. Have it
                reviewed and replaced with your actual terms before enabling live payments —
                Razorpay checks these pages during activation.
              </>
            )}
          </p>
        </div>
      )}

      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
      <p className="text-muted-foreground mt-2 text-sm">Last updated: {updated}</p>

      <div className="mt-8 flex flex-col gap-8">{children}</div>
    </div>
  )
}

/** One titled block of policy prose. */
export function LegalSection({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-base font-medium">{heading}</h2>
      <div className="text-muted-foreground mt-2 flex flex-col gap-3 text-sm leading-relaxed">
        {children}
      </div>
    </section>
  )
}
