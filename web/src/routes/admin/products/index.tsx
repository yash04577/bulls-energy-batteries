import { createFileRoute } from '@tanstack/react-router'
import { PagePlaceholder } from '@/components/PagePlaceholder'

export const Route = createFileRoute('/admin/products/')({
  component: () => (
    <PagePlaceholder
      title="Products"
      task="task 1.6"
      description="Product table, create/edit form and image upload."
    />
  ),
})
