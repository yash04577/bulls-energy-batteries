import { createRouter, parseSearchWith, stringifySearchWith } from '@tanstack/react-router'
import { QueryClient } from '@tanstack/react-query'
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query'
import { routeTree } from './routeTree.gen'

export interface RouterContext {
  queryClient: QueryClient
}

export function getRouter() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        retry: 1,
      },
    },
  })

  const router = createRouter({
    routeTree,
    context: { queryClient } satisfies RouterContext,
    scrollRestoration: true,
    defaultPreload: 'intent',

    /*
     * Treat every search param as a plain string instead of JSON.
     *
     * The default parser JSON-parses each value, so `?q=18650` arrives as the
     * number 18650. Our schema wants a string, the two disagree, and the
     * router "corrects" the URL to `?q=%2218650%22` via a 307 — exactly the
     * searches a battery shop gets most (18650, 21700, 32700) end up with an
     * ugly, redirecting, un-shareable URL.
     *
     * With identity parse/stringify, URLs stay literal and every
     * `validateSearch` coerces what it needs (numbers via Number()).
     */
    parseSearch: parseSearchWith((value) => value),
    stringifySearch: stringifySearchWith((value) => String(value)),
  })

  /**
   * Dehydrates the query cache into the SSR payload and rehydrates it on the
   * client. Without this, a loader's `ensureQueryData` would populate the
   * cache on the server, render the data into the HTML, and then the client
   * would start with an empty cache and immediately fetch it all again.
   */
  setupRouterSsrQueryIntegration({ router, queryClient })

  return router
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
