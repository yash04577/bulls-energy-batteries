import { createFileRoute } from '@tanstack/react-router'
import { PagePlaceholder } from '@/components/PagePlaceholder'

export const Route = createFileRoute('/_shop/signup')({
  component: () => (
    <PagePlaceholder
      title="Create account"
      task="task 1.5"
      description="Signup form with validation."
    />
  ),
})
