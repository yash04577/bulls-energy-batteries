import { createFileRoute } from '@tanstack/react-router'
import { PagePlaceholder } from '@/components/PagePlaceholder'

export const Route = createFileRoute('/_shop/privacy')({
  component: () => (
    <PagePlaceholder
      title="Privacy Policy"
      task="task 1.5"
      description="TODO: replace with real policy text."
    />
  ),
})
