import { Link } from '@tanstack/react-router'
import { AlertTriangle, RotateCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteHeader } from '@/components/layout/SiteHeader'

/**
 * Root error boundary. Deliberately shows no stack trace or raw message in
 * production — the detail goes to the console (and to Sentry in Phase 5),
 * while the user gets something they can act on.
 */
export function ErrorPage({ error, reset }: { error: unknown; reset?: () => void }) {
  const detail = import.meta.env?.DEV && error instanceof Error ? error.message : null

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col items-center justify-center px-4 py-20 text-center sm:px-6">
        <div className="bg-destructive/10 text-destructive flex size-14 items-center justify-center rounded-full">
          <AlertTriangle className="size-7" />
        </div>
        <h1 className="mt-6 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          Something went wrong
        </h1>
        <p className="text-muted-foreground mt-3 max-w-md text-pretty">
          This one is on us. Try again in a moment — if it keeps happening, please get in touch and
          tell us what you were doing.
        </p>

        {detail ? (
          <pre className="bg-muted text-muted-foreground mt-6 max-w-full overflow-x-auto rounded-lg p-4 text-left text-xs">
            {detail}
          </pre>
        ) : null}

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {reset ? (
            <Button onClick={reset}>
              <RotateCw className="size-4" />
              Try again
            </Button>
          ) : null}
          <Button asChild variant="outline">
            <Link to="/">Go to the homepage</Link>
          </Button>
          <Button asChild variant="ghost">
            <Link to="/support">Contact support</Link>
          </Button>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
