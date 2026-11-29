import { createFileRoute } from '@tanstack/react-router'
import { PagePlaceholder } from '@/components/PagePlaceholder'

export const Route = createFileRoute('/(consumer)/refund-policy/')({
  component: () => (
    <PagePlaceholder
      title="Refund & Cancellation Policy"
      task="task 1.5"
      description="TODO: replace with real policy text."
    />
  ),
})
