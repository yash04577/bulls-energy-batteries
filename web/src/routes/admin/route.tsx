import { Outlet, createFileRoute } from '@tanstack/react-router'
import { AdminShell } from '@/components/layout/AdminShell'
import { RequireAuth } from '@/components/RequireAuth'
import { SITE_NAME } from '@/lib/seo'

/**
 * Admin layout. Everything under /admin requires the admin role — except
 * /admin/login, which opts out of this layout via the `admin_.` prefix.
 *
 * This guard is for UX only; the API's requireAdmin middleware is what
 * actually protects admin data (CLAUDE.md section 5).
 */
export const Route = createFileRoute('/admin')({
  /*
   * The route guard is UX only, so these URLs are publicly reachable and were
   * therefore crawlable. Setting `noindex` on the layout means every page
   * under /admin inherits it, including ones added later.
   */
  head: () => ({
    meta: [{ title: `Admin — ${SITE_NAME}` }, { name: 'robots', content: 'noindex, nofollow' }],
  }),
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
