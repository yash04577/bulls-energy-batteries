import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import { loginRequestSchema, type LoginRequest } from '@store/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FormError, FormField } from '@/components/FormField'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { errorMessage } from '@/lib/api-error'

interface LoginFormProps {
  /** Where to go after signing in, when the URL carries no `redirect`. */
  fallbackRedirect: string
  redirect?: string | undefined
  /** The admin form refuses a non-admin account. */
  requireAdmin?: boolean
}

/** Shared by /login and /admin/login. */
export function LoginForm({ fallbackRedirect, redirect, requireAdmin = false }: LoginFormProps) {
  const { login, logout } = useAuth()
  const navigate = useNavigate()
  const { toast } = useToast()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginRequest>({
    resolver: zodResolver(loginRequestSchema),
    mode: 'onTouched',
  })

  async function onSubmit(values: LoginRequest) {
    setFormError(null)
    try {
      const result = await login(values)

      if (requireAdmin && result.user.role !== 'admin') {
        logout()
        setFormError('That account does not have admin access.')
        return
      }

      toast({ title: `Welcome back, ${result.user.name}`, variant: 'success' })
      // `redirect` is where the guard sent them from; otherwise the default.
      await navigate({ to: redirect ?? fallbackRedirect })
    } catch (caught) {
      setFormError(errorMessage(caught))
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
      <FormError>{formError}</FormError>

      <FormField label="Email" name="email" error={errors.email?.message}>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          autoFocus
          placeholder={requireAdmin ? 'admin@test.com' : 'you@example.com'}
          {...register('email')}
        />
      </FormField>

      <FormField label="Password" name="password" error={errors.password?.message}>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          {...register('password')}
        />
      </FormField>

      <Button type="submit" disabled={isSubmitting} className="mt-2">
        {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
        Sign in
      </Button>

      <p className="text-muted-foreground text-xs">
        Phase 1 mock: <code>user@test.com</code> and <code>admin@test.com</code> sign in with any
        password of 1+ characters.
      </p>
    </form>
  )
}
