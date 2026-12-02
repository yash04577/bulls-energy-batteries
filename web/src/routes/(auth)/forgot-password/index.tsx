import { useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, MailCheck } from 'lucide-react'
import { forgotPasswordRequestSchema, type ForgotPasswordRequest } from '@store/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AuthShell } from '@/components/layout/AuthShell'
import { FormError, FormField } from '@/components/FormField'
import { authService } from '@/services'
import { errorMessage } from '@/lib/api-error'
import { seo } from '@/lib/seo'

export const Route = createFileRoute('/(auth)/forgot-password/')({
  head: () => ({
    meta: seo({ title: 'Forgot password', description: 'Request a password reset link.' }),
  }),
  component: ForgotPasswordPage,
})

function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordRequest>({
    resolver: zodResolver(forgotPasswordRequestSchema),
    mode: 'onTouched',
  })

  async function onSubmit(values: ForgotPasswordRequest) {
    setFormError(null)
    try {
      await authService.forgotPassword(values)
      setSent(true)
    } catch (caught) {
      setFormError(errorMessage(caught))
    }
  }

  /*
   * The confirmation is deliberately the same whether or not the address is
   * registered — the endpoint must not reveal which emails have accounts
   * (CLAUDE.md section 7).
   */
  if (sent) {
    return (
      <AuthShell title="Check your email">
        <div className="flex flex-col items-center gap-4 text-center">
          <MailCheck className="text-success size-10" />
          <p className="text-muted-foreground text-sm">
            If that email is registered, we have sent a link to reset your password. The link
            expires in 30 minutes.
          </p>
          <Button asChild variant="outline" className="mt-2 w-full">
            <Link to="/login">Back to sign in</Link>
          </Button>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Forgot password" description="We will email you a link to set a new one.">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        <FormError>{formError}</FormError>

        <FormField label="Email" name="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" autoFocus {...register('email')} />
        </FormField>

        <Button type="submit" disabled={isSubmitting} className="mt-2">
          {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
          Send reset link
        </Button>

        <p className="text-center text-sm">
          <Link to="/login" className="text-muted-foreground hover:text-foreground">
            Back to sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  )
}
