import { createFileRoute } from '@tanstack/react-router'
import { PagePlaceholder } from '@/components/PagePlaceholder'

export const Route = createFileRoute('/(consumer)/cart/')({
  component: () => (
    <PagePlaceholder
      title="Your cart"
      task="task 1.4"
      description="Quantity controls, order summary and checkout."
    />
  ),
})
