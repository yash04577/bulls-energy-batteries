import { useCallback, useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import { otpCodeSchema, type AuthResponse, type SignupChallenge } from '@store/shared'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FormError, FormField } from '@/components/FormField'
import { useAuth } from '@/hooks/use-auth'
import { authService } from '@/services/auth-service'
import { errorMessage, isApiError } from '@/lib/api-error'

/**
 * Step two of signup: the emailed code. Submitting it is what creates the
 * account, so this form — not the details form before it — is where the
 * session begins.
 */

const formSchema = z.object({ code: otpCodeSchema })
type FormValues = z.infer<typeof formSchema>

/**
 * Whole seconds left until an ISO deadline, re-rendering once a second.
 *
 * It ticks a `now` and derives the remainder rather than storing it: a stored
 * countdown would have to be re-seeded whenever `deadline` moves — which a
 * resend does — and seeding it from an effect is the cascading-render pattern
 * React warns about. Derived, a new deadline is simply a different answer on
 * the very next render.
 *
 * This form only ever renders after a client-side submit, so seeding from
 * `Date.now()` cannot cause a hydration mismatch.
 */
function useCountdown(deadline: string): number {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  return Math.max(0, Math.ceil((new Date(deadline).getTime() - now) / 1000))
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return mins > 0 ? `${mins}:${String(secs).padStart(2, '0')}` : `${secs}s`
}

export function VerifyEmailForm({
  challenge,
  onChallengeChange,
  onVerified,
  onStartOver,
}: {
  challenge: SignupChallenge
  /** A resend moves both deadlines, so the parent holds the challenge. */
  onChallengeChange: (next: SignupChallenge) => void
  onVerified: (result: AuthResponse) => void | Promise<void>
  /** Back to the details form — after an expiry, or to correct the address. */
  onStartOver: () => void
}) {
  const { verifyEmail } = useAuth()
  const [formError, setFormError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [resending, setResending] = useState(false)

  const expiresIn = useCountdown(challenge.expiresAt)
  const resendIn = useCountdown(challenge.resendAvailableAt)

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(formSchema), mode: 'onSubmit' })

  async function onSubmit(values: FormValues) {
    setFormError(null)
    setNotice(null)
    try {
      onVerified(await verifyEmail({ email: challenge.email, code: values.code }))
    } catch (caught) {
      /*
       * These three mean the pending signup is gone, not that the code was
       * mistyped — there is nothing left to retry against, so send them back
       * to the details form rather than leaving them typing into a dead box.
       */
      if (
        isApiError(caught) &&
        (caught.code === 'NO_PENDING_SIGNUP' ||
          caught.code === 'OTP_ATTEMPTS_EXCEEDED' ||
          caught.code === 'EMAIL_TAKEN')
      ) {
        onStartOver()
      }

      setFormError(errorMessage(caught))

      // A wrong code tells us how many tries are left, which is worth saying
      // out loud before someone runs out of them.
      const details = isApiError(caught) ? caught.details : null
      const remaining =
        typeof details === 'object' && details !== null && 'attemptsRemaining' in details
          ? (details as { attemptsRemaining: unknown }).attemptsRemaining
          : null

      if (typeof remaining === 'number' && remaining > 0) {
        setFormError(
          `That code is not right. ${remaining} ${remaining === 1 ? 'try' : 'tries'} left.`,
        )
      }

      setValue('code', '')
    }
  }

  const resend = useCallback(async () => {
    setFormError(null)
    setNotice(null)
    setResending(true)
    try {
      onChallengeChange(await authService.resendOtp({ email: challenge.email }))
      setValue('code', '')
      setNotice('We have sent a new code.')
    } catch (caught) {
      if (isApiError(caught) && caught.code === 'NO_PENDING_SIGNUP') onStartOver()
      setFormError(errorMessage(caught))
    } finally {
      setResending(false)
    }
  }, [challenge.email, onChallengeChange, onStartOver, setValue])

  const expired = expiresIn === 0

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
      <FormError>{formError}</FormError>

      {notice ? (
        <p role="status" className="bg-success/10 text-success rounded-lg px-3 py-2 text-sm">
          {notice}
        </p>
      ) : null}

      <FormField
        label="Verification code"
        name="code"
        error={errors.code?.message}
        hint={
          expired
            ? 'This code has expired. Ask for a new one below.'
            : `Expires in ${formatDuration(expiresIn)}`
        }
      >
        <Input
          id="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          autoFocus
          placeholder="000000"
          className="text-center font-mono text-xl tracking-[0.5em]"
          {...register('code')}
        />
      </FormField>

      <Button type="submit" disabled={isSubmitting || expired} className="mt-2">
        {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
        Verify and create account
      </Button>

      <div className="text-muted-foreground flex flex-col items-center gap-1 text-sm">
        <button
          type="button"
          onClick={resend}
          disabled={resending || resendIn > 0}
          className="text-primary font-medium hover:underline disabled:text-muted-foreground disabled:no-underline"
        >
          {resending
            ? 'Sending…'
            : resendIn > 0
              ? `Resend code in ${formatDuration(resendIn)}`
              : 'Resend code'}
        </button>

        <button type="button" onClick={onStartOver} className="hover:text-foreground underline">
          Use a different email
        </button>
      </div>
    </form>
  )
}
