import { createFileRoute } from '@tanstack/react-router'
import { AuthShell } from '@/components/layout/AuthShell'
import { SignInForm } from '@/components/SignInForm'
import { seo } from '@/lib/seo'

/**
 * Admin sign-in. The `admin_` folder opts this route out of the `/admin`
 * layout, so it renders without the sidebar and without the admin guard —
 * otherwise signing in would redirect to itself forever.
 *
 * There is no admin signup: admins come from the seed script.
 */
export const Route = createFileRoute('/admin_/login/')({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => {
    const redirect = typeof search.redirect === 'string' ? search.redirect : undefined
    return redirect ? { redirect } : {}
  },
  head: () => ({
    meta: [
      ...seo({ title: 'Admin sign in', description: 'Staff access only.' }),
      { name: 'robots', content: 'noindex' },
    ],
  }),
  component: AdminLoginPage,
})

function AdminLoginPage() {
  const { redirect } = Route.useSearch()

  return (
    <AuthShell title="Admin sign in" description="Staff access only.">
      <SignInForm fallbackRedirect="/admin" redirect={redirect} requireAdmin />
    </AuthShell>
  )
}
