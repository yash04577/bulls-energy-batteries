import { createFileRoute } from '@tanstack/react-router'
import { PagePlaceholder } from '@/components/PagePlaceholder'
import { RequireAuth } from '@/components/RequireAuth'

/** Signed-in only. The guard is UX; the API enforces ownership. */
export const Route = createFileRoute('/(consumer)/orders/')({
  component: () => (
    <RequireAuth>
      <PagePlaceholder
        title="My orders"
        task="task 1.5"
        description="Order history with status badges and pagination."
      />
    </RequireAuth>
  ),
})
