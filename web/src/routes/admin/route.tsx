import { Outlet, createFileRoute } from '@tanstack/react-router'
import { AdminShell } from '@/components/layout/AdminShell'
import { RequireAuth } from '@/components/RequireAuth'

/**
 * Admin layout. Everything under /admin requires the admin role — except
 * /admin/login, which opts out of this layout via the `admin_.` prefix.
 *
 * This guard is for UX only; the API's requireAdmin middleware is what
 * actually protects admin data (CLAUDE.md section 5).
 */
export const Route = createFileRoute('/admin')({
  component: AdminLayout,
})

function AdminLayout() {
  return (
    <RequireAuth role="admin">
      <AdminShell>
        <Outlet />
      </AdminShell>
    </RequireAuth>
  )
}
