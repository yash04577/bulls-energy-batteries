import { createFileRoute } from '@tanstack/react-router'
import { PagePlaceholder } from '@/components/PagePlaceholder'

export const Route = createFileRoute('/_shop/support')({
  component: () => (
    <PagePlaceholder title="Support" task="task 1.5" description="Contact form and FAQ." />
  ),
})
