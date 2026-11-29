import { createFileRoute } from '@tanstack/react-router'
import { SignInForm } from '@/components/SignInForm'
import { Logo } from '@/components/layout/Logo'

/**
 * Admin sign-in. The `admin_.` prefix opts this route out of the `/admin`
 * layout, so it renders without the sidebar and without the admin guard —
 * otherwise signing in would redirect to itself forever.
 *
 * There is no admin signup: admins come from the seed script.
 */
export const Route = createFileRoute('/admin_/login')({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => {
    const redirect = typeof search.redirect === 'string' ? search.redirect : undefined
    return redirect ? { redirect } : {}
  },
  component: AdminLoginPage,
})

function AdminLoginPage() {
  const { redirect } = Route.useSearch()

  return (
    <div className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="flex justify-center">
          <Logo />
        </div>
        <h1 className="mt-8 text-center text-2xl font-semibold tracking-tight">Admin sign in</h1>
        <p className="text-muted-foreground mt-1 text-center text-sm">Staff access only.</p>
        <div className="mt-6">
          <SignInForm fallbackRedirect="/admin" redirect={redirect} requireAdmin />
        </div>
      </div>
    </div>
  )
}
