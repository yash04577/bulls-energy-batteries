import { useState } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import { z } from 'zod'
import { passwordSchema } from '@store/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AuthShell } from '@/components/layout/AuthShell'
import { FormError, FormField } from '@/components/FormField'
import { authService } from '@/services'
import { useToast } from '@/hooks/use-toast'
import { errorMessage } from '@/lib/api-error'
import { seo } from '@/lib/seo'

/**
 * Client-side only: the API takes `{ token, password }`, but a confirmation
 * field is worth having when the user cannot see what they typed. The token
 * comes from the URL, not the form.
 */
const resetFormSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

type ResetFormValues = z.infer<typeof resetFormSchema>

export const Route = createFileRoute('/(auth)/reset-password/')({
  validateSearch: (search: Record<string, unknown>): { token?: string } => {
    const token = typeof search.token === 'string' ? search.token : undefined
    return token ? { token } : {}
  },
  head: () => ({
    meta: seo({ title: 'Reset password', description: 'Choose a new password.' }),
  }),
  component: ResetPasswordPage,
})

function ResetPasswordPage() {
  const { token } = Route.useSearch()
  const navigate = useNavigate()
  const { toast } = useToast()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetFormValues>({
    resolver: zodResolver(resetFormSchema),
    mode: 'onTouched',
  })

  async function onSubmit(values: ResetFormValues) {
    if (!token) return
    setFormError(null)
    try {
      await authService.resetPassword({ token, password: values.password })
      toast({ title: 'Password updated', description: 'You can sign in now.', variant: 'success' })
      await navigate({ to: '/login' })
    } catch (caught) {
      setFormError(errorMessage(caught))
    }
  }

  // Someone opened the page directly rather than through the emailed link.
  if (!token) {
    return (
      <AuthShell title="Reset link needed">
        <p className="text-muted-foreground text-center text-sm">
          This page needs the link from your reset email. Request a new one if it has expired.
        </p>
        <Button asChild className="mt-6 w-full">
          <Link to="/forgot-password">Request a reset link</Link>
        </Button>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Choose a new password">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        <FormError>{formError}</FormError>

        <FormField
          label="New password"
          name="password"
          error={errors.password?.message}
          hint="At least 8 characters"
        >
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            autoFocus
            {...register('password')}
          />
        </FormField>

        <FormField
          label="Confirm password"
          name="confirmPassword"
          error={errors.confirmPassword?.message}
        >
          <Input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            {...register('confirmPassword')}
          />
        </FormField>

        <Button type="submit" disabled={isSubmitting} className="mt-2">
          {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
          Update password
        </Button>

        <p className="text-muted-foreground text-xs">
          Phase 1 mock: the token <code>expired</code> shows the expiry error, and any token under 8
          characters shows the invalid-link error.
        </p>
      </form>
    </AuthShell>
  )
}
