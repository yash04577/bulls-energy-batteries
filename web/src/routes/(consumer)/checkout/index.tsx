import { createFileRoute } from '@tanstack/react-router'
import { PagePlaceholder } from '@/components/PagePlaceholder'
import { RequireAuth } from '@/components/RequireAuth'

/** Signed-in only. The guard is UX; the API enforces ownership. */
export const Route = createFileRoute('/(consumer)/checkout/')({
  component: () => (
    <RequireAuth>
      <PagePlaceholder
        title="Checkout"
        task="task 1.4"
        description="Address form, order summary and Pay now."
      />
    </RequireAuth>
  ),
})
