import { createFileRoute } from '@tanstack/react-router'
import { PagePlaceholder } from '@/components/PagePlaceholder'

export const Route = createFileRoute('/admin/orders/')({
  component: () => (
    <PagePlaceholder
      title="Orders"
      task="task 1.6"
      description="Order table, status filters and the status dropdown."
    />
  ),
})
