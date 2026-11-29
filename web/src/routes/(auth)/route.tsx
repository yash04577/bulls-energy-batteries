import { Outlet, createFileRoute } from '@tanstack/react-router'

/**
 * Auth layout.
 *
 * A route group rather than a path segment, so these pages keep their
 * top-level URLs (`/login`, not `/auth/login`) while rendering outside the
 * storefront chrome. The centred card itself lives in `AuthShell`, which each
 * page applies with its own title.
 *
 * `noindex` is set here so every page in the group inherits it — sign-in and
 * password pages should never appear in search results.
 */
export const Route = createFileRoute('/(auth)')({
  head: () => ({
    meta: [{ name: 'robots', content: 'noindex' }],
  }),
  component: () => <Outlet />,
})
