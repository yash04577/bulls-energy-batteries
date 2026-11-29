import { createFileRoute } from '@tanstack/react-router'
import { AuthShell } from '@/components/layout/AuthShell'
import { PagePlaceholder } from '@/components/PagePlaceholder'
import { seo } from '@/lib/seo'

/** Task 1.5 builds the real form; `token` comes from the emailed link. */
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

  return (
    <AuthShell title="Reset password">
      <PagePlaceholder
        title="Reset password"
        task="task 1.5"
        description={
          token
            ? 'Set a new password using the token from your email link.'
            : 'This page needs a ?token=… from the reset email.'
        }
      />
    </AuthShell>
  )
}
