import { createFileRoute } from '@tanstack/react-router'
import { PagePlaceholder } from '@/components/PagePlaceholder'

/**
 * Browse page. Task 1.3 builds the real grid with category, price and sort
 * filters; `q` is declared now because the header search box navigates here.
 */
export const Route = createFileRoute('/_shop/products/')({
  // The return type keeps `q` optional, so links to /products need not pass it.
  validateSearch: (search: Record<string, unknown>): { q?: string } => {
    const q = typeof search.q === 'string' && search.q.trim() ? search.q.trim() : undefined
    return q ? { q } : {}
  },
  component: BrowsePage,
})

function BrowsePage() {
  const { q } = Route.useSearch()

  return (
    <PagePlaceholder
      title={q ? `Search results for "${q}"` : 'All products'}
      task="task 1.3"
      description="Search, category and price filters, sorting, pagination and URL-synced state."
    />
  )
}
