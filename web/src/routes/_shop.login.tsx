import { Link, createFileRoute } from '@tanstack/react-router'
import { SignInForm } from '@/components/SignInForm'

/** Task 1.5 replaces this with the full login page. */
export const Route = createFileRoute('/_shop/login')({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => {
    const redirect = typeof search.redirect === 'string' ? search.redirect : undefined
    return redirect ? { redirect } : {}
  },
  component: LoginPage,
})

function LoginPage() {
  const { redirect } = Route.useSearch()

  return (
    <div className="mx-auto w-full max-w-sm py-10">
      <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
      <p className="text-muted-foreground mt-1 text-sm">
        New here?{' '}
        <Link to="/signup" className="text-primary font-medium hover:underline">
          Create an account
        </Link>
      </p>

      <div className="mt-6">
        <SignInForm fallbackRedirect="/" redirect={redirect} />
      </div>

      <p className="mt-4 text-sm">
        <Link to="/forgot-password" className="text-muted-foreground hover:text-foreground">
          Forgot your password?
        </Link>
      </p>
    </div>
  )
}
