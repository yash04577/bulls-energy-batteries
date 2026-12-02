import { useState } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import type { z } from 'zod'
import {
  signupRequestSchema,
  type SignupChallenge,
  type SignupRequest,
} from '@store/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AuthShell } from '@/components/layout/AuthShell'
import { FormError, FormField } from '@/components/FormField'
import { VerifyEmailForm } from '@/components/VerifyEmailForm'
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

/**
 * Signup is two steps. Step one posts the details and gets a code emailed;
 * step two enters that code, which is the request that actually creates the
 * account. The challenge returned by step one is what switches between them —
 * nothing is persisted, so a reload puts you back at the details form, which
 * is correct: the code is still valid and resubmitting the form inside the
 * cooldown reuses it rather than sending a second one.
 */
function SignupPage() {
  const { signup } = useAuth()
  const navigate = useNavigate()
  const { toast } = useToast()
  const [formError, setFormError] = useState<string | null>(null)
  const [challenge, setChallenge] = useState<SignupChallenge | null>(null)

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
      setChallenge(await signup(values))
    } catch (caught) {
      setFormError(errorMessage(caught))
    }
  }

  if (challenge) {
    return (
      <AuthShell
        title="Check your email"
        description={
          <>
            We have sent a 6-digit code to{' '}
            <span className="text-foreground font-medium">{challenge.email}</span>. Enter it below
            to finish creating your account.
          </>
        }
      >
        <VerifyEmailForm
          challenge={challenge}
          onChallengeChange={setChallenge}
          onStartOver={() => setChallenge(null)}
          onVerified={async (result) => {
            toast({ title: `Welcome, ${result.user.name}`, variant: 'success' })
            await navigate({ to: '/' })
          }}
        />
      </AuthShell>
    )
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
          Send verification code
        </Button>

        <p className="text-muted-foreground text-center text-xs">
          We will email you a 6-digit code to confirm this address.
        </p>
      </form>
    </AuthShell>
  )
}
