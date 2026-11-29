import { createFileRoute } from '@tanstack/react-router'
import { PagePlaceholder } from '@/components/PagePlaceholder'

export const Route = createFileRoute('/_shop/forgot-password')({
  component: () => (
    <PagePlaceholder title="Forgot password" task="task 1.5" description="Request a reset link." />
  ),
})
