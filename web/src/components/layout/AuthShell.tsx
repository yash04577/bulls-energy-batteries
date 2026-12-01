import type { ReactNode } from 'react'
import { Logo } from './Logo'

/**
 * Centred card used by every sign-in / sign-up style page.
 *
 * Auth pages deliberately drop the storefront header and footer: there is
 * nothing to browse or search mid-sign-in, and the empty chrome just competes
 * with the form. Shared by the `(auth)` layout route and `/admin/login`,
 * which sits outside that group because of its URL.
 */
export function AuthShell({
  title,
  description,
  children,
}: {
  title: string
  description?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="bg-muted/40 flex min-h-dvh flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="flex justify-center">
          <Logo size="lg" />
        </div>

        <div className="bg-card mt-8 rounded-2xl border p-6 shadow-sm sm:p-8">
          <div className="text-center">
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            {description ? (
              <div className="text-muted-foreground mt-1 text-sm">{description}</div>
            ) : null}
          </div>

          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  )
}
