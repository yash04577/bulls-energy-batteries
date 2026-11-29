import { createFileRoute } from '@tanstack/react-router'
import { PagePlaceholder } from '@/components/PagePlaceholder'
import { RequireAuth } from '@/components/RequireAuth'

/** Signed-in only. The guard is UX; the API enforces ownership. */
export const Route = createFileRoute('/(consumer)/profile/')({
  component: () => (
    <RequireAuth>
      <PagePlaceholder
        title="Profile"
        task="task 1.5"
        description="Edit details, manage addresses and change password."
      />
    </RequireAuth>
  ),
})
