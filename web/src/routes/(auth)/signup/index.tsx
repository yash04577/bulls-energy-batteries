import { useState } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import type { z } from 'zod'
import { signupRequestSchema, type SignupRequest } from '@store/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AuthShell } from '@/components/layout/AuthShell'
import { FormError, FormField } from '@/components/FormField'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { errorMessage } from '@/lib/api-error'
import { seo } from '@/lib/seo'

export const Route = createFileRoute('/(auth)/signup/')({
  head: () => ({
    meta: seo({ title: 'Create account', description: 'Create a Bulls Energy account.' }),
  }),
  component: SignupPage,
})

/**
 * The form's *input* type, which differs from `SignupRequest`. `phone` is
 * preprocessed so a blank field means "not given", so going in it is whatever
 * the input holds and coming out it is a valid number or `undefined` — hence
 * the separate input/output generics below.
 */
type SignupFormValues = z.input<typeof signupRequestSchema>

function SignupPage() {
  const { signup } = useAuth()
  const navigate = useNavigate()
  const { toast } = useToast()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupFormValues, unknown, SignupRequest>({
    resolver: zodResolver(signupRequestSchema),
    mode: 'onTouched',
  })

  async function onSubmit(values: SignupRequest) {
    setFormError(null)
    try {
      const result = await signup(values)
      toast({ title: `Welcome, ${result.user.name}`, variant: 'success' })
      await navigate({ to: '/' })
    } catch (caught) {
      setFormError(errorMessage(caught))
    }
  }

  return (
    <AuthShell
      title="Create account"
      description={
        <>
          Already have one?{' '}
          <Link to="/login" className="text-primary font-medium hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        <FormError>{formError}</FormError>

        <FormField label="Name" name="name" error={errors.name?.message}>
          <Input id="name" autoComplete="name" autoFocus {...register('name')} />
        </FormField>

        <FormField label="Email" name="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" {...register('email')} />
        </FormField>

        <FormField
          label="Phone"
          name="phone"
          optional
          error={errors.phone?.message}
          hint="10-digit Indian mobile number"
        >
          <Input
            id="phone"
            inputMode="numeric"
            autoComplete="tel-national"
            {...register('phone')}
          />
        </FormField>

        <FormField
          label="Password"
          name="password"
          error={errors.password?.message}
          hint="At least 8 characters"
        >
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            {...register('password')}
          />
        </FormField>

        <Button type="submit" disabled={isSubmitting} className="mt-2">
          {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
          Create account
        </Button>
      </form>
    </AuthShell>
  )
}
