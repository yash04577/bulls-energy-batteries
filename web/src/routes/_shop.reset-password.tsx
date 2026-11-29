import { createFileRoute } from '@tanstack/react-router'
import { PagePlaceholder } from '@/components/PagePlaceholder'

/** Task 1.5 builds the real form; `token` comes from the emailed link. */
export const Route = createFileRoute('/_shop/reset-password')({
  validateSearch: (search: Record<string, unknown>): { token?: string } => {
    const token = typeof search.token === 'string' ? search.token : undefined
    return token ? { token } : {}
  },
  component: ResetPasswordPage,
})

function ResetPasswordPage() {
  const { token } = Route.useSearch()

  return (
    <PagePlaceholder
      title="Reset password"
      task="task 1.5"
      description={
        token
          ? 'Set a new password using the token from your email link.'
          : 'This page needs a ?token=… from the reset email.'
      }
    />
  )
}
