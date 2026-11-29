import { createFileRoute } from '@tanstack/react-router'
import { AuthShell } from '@/components/layout/AuthShell'
import { PagePlaceholder } from '@/components/PagePlaceholder'
import { seo } from '@/lib/seo'

export const Route = createFileRoute('/(auth)/signup/')({
  head: () => ({
    meta: seo({ title: 'Create account', description: 'Signup form with validation.' }),
  }),
  component: () => (
    <AuthShell title="Create account">
      <PagePlaceholder
        title="Create account"
        task="task 1.5"
        description="Signup form with validation."
      />
    </AuthShell>
  ),
})
