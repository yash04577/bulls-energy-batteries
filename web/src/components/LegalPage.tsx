import type { ReactNode } from 'react'
import { POLICY_UPDATED } from '@/lib/business'

/**
 * Shared chrome for the policy pages.
 *
 * Razorpay reads Terms, Privacy, Refund/Cancellation, Shipping, About and
 * Contact during activation, so each one carries a visible "last updated"
 * date. A policy with no date reads as unmaintained, and the date is also
 * what tells a customer which version applied to their order.
 */
export function LegalPage({
  title,
  intro,
  updated = POLICY_UPDATED,
  children,
}: {
  title: string
  /** One or two sentences under the heading, before the first section. */
  intro?: ReactNode
  /** Override only for a page revised on its own schedule. */
  updated?: string
  children: ReactNode
}) {
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
      <p className="text-muted-foreground mt-2 text-sm">Last updated: {updated}</p>

      {intro ? (
        <div className="text-muted-foreground mt-6 flex flex-col gap-3 text-sm leading-relaxed">
          {intro}
        </div>
      ) : null}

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
