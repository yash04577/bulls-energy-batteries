import type { ReactNode } from 'react'
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRouteWithContext,
  useRouter,
} from '@tanstack/react-router'
import { QueryClientProvider } from '@tanstack/react-query'
import type { RouterContext } from '../router'
import { AuthProvider } from '@/hooks/use-auth'
import { ToastProvider } from '@/hooks/use-toast'
import { Toaster } from '@/components/Toaster'
import { ErrorPage } from '@/components/ErrorPage'
import { NotFoundPage } from '@/components/NotFoundPage'
import appCss from '../styles.css?url'

export const Route = createRootRouteWithContext<RouterContext>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Bulls Energy — Lithium cells, packs and chargers' },
      {
        name: 'description',
        content:
          'Lithium cells, battery packs, chargers and pack-building parts, shipped across India.',
      },
      { name: 'theme-color', content: '#1A222E' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32.png' },
      { rel: 'icon', type: 'image/png', sizes: '16x16', href: '/favicon-16.png' },
      { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' },
    ],
  }),
  // Catch-all for unmatched URLs and for anything a route throws. Both render
  // with the full storefront chrome, which needs the providers in the shell.
  notFoundComponent: NotFoundPage,
  errorComponent: ({ error, reset }) => <ErrorPage error={error} reset={reset} />,
  shellComponent: RootDocument,
  component: () => <Outlet />,
})

/**
 * The document, and every provider the app needs.
 *
 * These live in `shellComponent` rather than `component` because the shell
 * renders *outside* the root error boundary. With the providers inside the
 * route component, anything that tripped the boundary swapped them out for
 * `ErrorPage` — which renders `SiteHeader`, which reads auth and cart context
 * — so the error page itself threw "useAuth must be used inside
 * <AuthProvider>" and took the whole page down on hydration. The shell keeps
 * them mounted no matter what the route below does.
 *
 * `queryClient` is read off the router rather than the match context for the
 * same reason: the shell has to render even when the match is in an error
 * state.
 */
function RootDocument({ children }: { children: ReactNode }) {
  const { queryClient } = useRouter().options.context

  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <ToastProvider>
              {children}
              <Toaster />
            </ToastProvider>
          </AuthProvider>
        </QueryClientProvider>
        <Scripts />
      </body>
    </html>
  )
}
