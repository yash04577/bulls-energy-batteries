import { useEffect, type ReactNode } from 'react'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { Loader2 } from 'lucide-react'
import { useAuth } from '@/hooks/use-auth'

interface RequireAuthProps {
  children: ReactNode
  /** `admin` also requires the admin role and sends you to /admin/login. */
  role?: 'user' | 'admin'
}

/**
 * UX-only route guard (CLAUDE.md section 5 — the API's role middleware is what
 * actually protects anything).
 *
 * It runs as a component rather than in `beforeLoad` on purpose: the token is
 * in localStorage, which does not exist during SSR, so the check can only
 * happen after hydration. Pages behind this guard are client-rendered.
 */
export function RequireAuth({ children, role = 'user' }: RequireAuthProps) {
  const { status, user } = useAuth()
  const navigate = useNavigate()
  const href = useRouterState({ select: (state) => state.location.href })

  const loginPath = role === 'admin' ? '/admin/login' : '/login'
  const needsRole = role === 'admin' && user?.role !== 'admin'
  const blocked = status === 'anonymous' || (status === 'authenticated' && needsRole)

  useEffect(() => {
    if (status === 'loading' || !blocked) return
    // `redirect` lets the login page send the user back where they were headed.
    navigate({ to: loginPath, search: { redirect: href }, replace: true })
  }, [status, blocked, navigate, loginPath, href])

  if (status === 'loading' || blocked) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center" aria-busy="true">
        <Loader2 className="text-muted-foreground size-6 animate-spin" />
        <span className="sr-only">Checking your account…</span>
      </div>
    )
  }

  return <>{children}</>
}
