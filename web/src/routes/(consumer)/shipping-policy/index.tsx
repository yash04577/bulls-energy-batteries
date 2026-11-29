import { createFileRoute } from '@tanstack/react-router'
import { PagePlaceholder } from '@/components/PagePlaceholder'

export const Route = createFileRoute('/(consumer)/shipping-policy/')({
  component: () => (
    <PagePlaceholder
      title="Shipping Policy"
      task="task 1.5"
      description="TODO: replace with real policy text."
    />
  ),
})
