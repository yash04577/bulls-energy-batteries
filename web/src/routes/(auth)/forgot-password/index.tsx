import { createFileRoute } from '@tanstack/react-router'
import { AuthShell } from '@/components/layout/AuthShell'
import { PagePlaceholder } from '@/components/PagePlaceholder'
import { seo } from '@/lib/seo'

export const Route = createFileRoute('/(auth)/forgot-password/')({
  head: () => ({
    meta: seo({ title: 'Forgot password', description: 'Request a password reset link.' }),
  }),
  component: () => (
    <AuthShell title="Forgot password">
      <PagePlaceholder
        title="Forgot password"
        task="task 1.5"
        description="Request a password reset link."
      />
    </AuthShell>
  ),
})
