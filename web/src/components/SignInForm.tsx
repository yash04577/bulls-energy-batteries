import { useState, type FormEvent } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { errorMessage } from '@/lib/api-error'

interface SignInFormProps {
  /** Where to go after signing in, when there is no `redirect` in the URL. */
  fallbackRedirect: string
  redirect?: string | undefined
  /** Admin form refuses a non-admin account. */
  requireAdmin?: boolean
}

/**
 * Minimal working sign-in, shared by /login and /admin/login.
 *
 * Task 1.5 replaces this with the full auth pages (validation via
 * react-hook-form + Zod, signup, forgot/reset). It exists now so the route
 * guards can actually be exercised end to end.
 */
export function SignInForm({ fallbackRedirect, redirect, requireAdmin = false }: SignInFormProps) {
  const { login, logout } = useAuth()
  const navigate = useNavigate()
  const { toast } = useToast()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting) return

    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') ?? '')
    const password = String(form.get('password') ?? '')

    setIsSubmitting(true)
    setError(null)
    try {
      const result = await login({ email, password })

      if (requireAdmin && result.user.role !== 'admin') {
        logout()
        setError('That account does not have admin access.')
        return
      }

      toast({ title: `Welcome back, ${result.user.name}`, variant: 'success' })
      await navigate({ to: redirect ?? fallbackRedirect })
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      {error ? (
        <p role="alert" className="bg-destructive/10 text-destructive rounded-lg px-3 py-2 text-sm">
          {error}
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={requireAdmin ? 'admin@test.com' : 'user@test.com'}
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          defaultValue="anypassword"
        />
      </div>

      <Button type="submit" disabled={isSubmitting} className="mt-2">
        {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
        Sign in
      </Button>

      <p className="text-muted-foreground text-xs">
        Phase 1 mock: <code>user@test.com</code> and <code>admin@test.com</code> sign in with any
        password.
      </p>
    </form>
  )
}
