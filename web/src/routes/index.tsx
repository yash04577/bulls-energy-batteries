import { createFileRoute } from '@tanstack/react-router'
import type { HealthStatus } from '@store/shared'
import { Button } from '@/components/ui/button'

export const Route = createFileRoute('/')({
  component: Home,
})

function Home() {
  // Proves @store/shared types resolve inside the web app. Phase 1 replaces
  // this placeholder page with the real landing page.
  const scaffoldCheck: HealthStatus = {
    status: 'ok',
    uptime: 0,
    timestamp: '1970-01-01T00:00:00.000Z',
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center gap-8 px-6 py-16">
      <div>
        <p className="text-muted-foreground text-sm font-medium tracking-wide uppercase">Phase 1</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">Store</h1>
        <p className="text-muted-foreground mt-4 text-lg">
          Monorepo scaffold is up. TanStack Start, Tailwind, shadcn/ui and TanStack Query are wired,
          and the API skeleton is serving{' '}
          <code className="bg-muted rounded px-1.5 py-0.5 text-sm">/health</code>.
        </p>
      </div>

      <dl className="grid gap-4 rounded-xl border p-5 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">Shared contract</dt>
          <dd className="font-medium">@store/shared &rarr; {scaffoldCheck.status}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">API</dt>
          <dd className="font-medium">http://localhost:4000/health</dd>
        </div>
      </dl>

      <div>
        <Button asChild>
          <a href="http://localhost:4000/health">Check API health</a>
        </Button>
      </div>
    </main>
  )
}
