import { Link, createFileRoute } from '@tanstack/react-router'
import { AuthShell } from '@/components/layout/AuthShell'
import { SignInForm } from '@/components/SignInForm'
import { seo } from '@/lib/seo'

/** Task 1.5 replaces this with the full login page. */
export const Route = createFileRoute('/(auth)/login/')({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => {
    const redirect = typeof search.redirect === 'string' ? search.redirect : undefined
    return redirect ? { redirect } : {}
  },
  // `noindex` is inherited from the (auth) layout.
  head: () => ({
    meta: seo({ title: 'Sign in', description: 'Sign in to your Bulls Energy account.' }),
  }),
  component: LoginPage,
})

function LoginPage() {
  const { redirect } = Route.useSearch()

  return (
    <AuthShell
      title="Sign in"
      description={
        <>
          New here?{' '}
          <Link to="/signup" className="text-primary font-medium hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <SignInForm fallbackRedirect="/" redirect={redirect} />
      <p className="mt-4 text-center text-sm">
        <Link to="/forgot-password" className="text-muted-foreground hover:text-foreground">
          Forgot your password?
        </Link>
      </p>
    </AuthShell>
  )
}
