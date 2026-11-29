import { createFileRoute } from '@tanstack/react-router'
import { PagePlaceholder } from '@/components/PagePlaceholder'

export const Route = createFileRoute('/(consumer)/terms/')({
  component: () => (
    <PagePlaceholder
      title="Terms & Conditions"
      task="task 1.5"
      description="TODO: replace with real policy text."
    />
  ),
})
