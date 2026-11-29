import { createFileRoute } from '@tanstack/react-router'
import { PagePlaceholder } from '@/components/PagePlaceholder'

export const Route = createFileRoute('/admin/users/')({
  component: () => (
    <PagePlaceholder
      title="Users"
      task="task 1.6"
      description="Read-only user listing with order counts."
    />
  ),
})
