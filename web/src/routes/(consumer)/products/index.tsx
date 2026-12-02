import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { SlidersHorizontal } from 'lucide-react'
import { productSortSchema, type ProductListQuery, type ProductSort } from '@store/shared'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { ProductCard } from '@/components/ProductCard'
import { ProductGridSkeleton } from '@/components/Skeletons'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
// import { Pagination } from '@/components/Pagination'
import { ActiveFilterChips, ProductFilters, type FilterValues } from '@/components/ProductFilters'

/**
 * Not enough products yet to need pagination — this fetches the first 20
 * (there is no page-size control in the UI either, see `Pagination` below).
 * Swap back to `DEFAULT_PAGE_SIZE` from `@store/shared` once the catalogue
 * grows past a single page.
 */
const PAGE_SIZE = 40
import { productQueries } from '@/lib/queries'
import { canonical, seo } from '@/lib/seo'

/**
 * Every filter lives in the URL, so a filtered view is shareable, survives a
 * refresh and works with the back button. All keys are optional, which keeps
 * a bare `<Link to="/products">` valid.
 *
 * Prices are in **rupees**, like everywhere else in the app and like the
 * API's own `ProductListQuery`, so a shared URL reads the way a human would
 * write it: `?minPrice=500&maxPrice=5000`.
 */
export interface ProductSearch {
  q?: string
  category?: string
  minPrice?: number
  maxPrice?: number
  sort?: ProductSort
  page?: number
}

function positiveInt(value: unknown): number | undefined {
  const n = Number(value)
  return Number.isInteger(n) && n >= 0 ? n : undefined
}

/**
 * Search values are **not** always strings. The router's default parser
 * JSON-parses each param, so `?q=18650` arrives as the number 18650 — which
 * matters here, where part numbers (18650, 21700, 32700) are the most common
 * searches. Coerce rather than type-check, or those queries vanish silently.
 */
function asText(value: unknown): string | undefined {
  if (value === undefined || value === null || typeof value === 'object') return undefined
  const text = String(value).trim()
  return text || undefined
}

function validateSearch(search: Record<string, unknown>): ProductSearch {
  const out: ProductSearch = {}

  const q = asText(search.q)
  if (q) out.q = q
  const category = asText(search.category)
  if (category) out.category = category

  const min = positiveInt(search.minPrice)
  const max = positiveInt(search.maxPrice)
  if (min !== undefined) out.minPrice = min
  if (max !== undefined) out.maxPrice = max

  const sort = productSortSchema.safeParse(search.sort)
  if (sort.success && sort.data !== 'newest') out.sort = sort.data

  const page = positiveInt(search.page)
  if (page !== undefined && page > 1) out.page = page

  return out
}

/** URL search params → the query the service expects, with defaults applied. */
function toListQuery(search: ProductSearch): ProductListQuery {
  return {
    ...(search.q === undefined ? {} : { q: search.q }),
    ...(search.category === undefined ? {} : { category: search.category }),
    ...(search.minPrice === undefined ? {} : { minPrice: search.minPrice }),
    ...(search.maxPrice === undefined ? {} : { maxPrice: search.maxPrice }),
    sort: search.sort ?? 'newest',
    page: search.page ?? 1,
    pageSize: PAGE_SIZE,
  }
}

const SORT_LABELS: Record<ProductSort, string> = {
  newest: 'Newest first',
  price_asc: 'Price: low to high',
  price_desc: 'Price: high to low',
  name_asc: 'Name: A to Z',
}

export const Route = createFileRoute('/(consumer)/products/')({
  validateSearch,
  // Re-runs the loader whenever any filter changes, so a shared URL renders
  // its results server-side rather than fetching after hydration.
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(productQueries.list(toListQuery(deps))),
      context.queryClient.ensureQueryData(productQueries.categories()),
    ])
    return { q: deps.q, category: deps.category }
  },
  head: ({ loaderData }) => {
    const title = loaderData?.q
      ? `Search: ${loaderData.q}`
      : (loaderData?.category ?? 'All products')

    return {
      meta: seo({
        title,
        description:
          'Browse lithium cells, battery packs, chargers, BMS boards and pack-building parts.',
        path: '/products',
      }),
      links: canonical('/products'),
    }
  },
  component: BrowsePage,
})

function BrowsePage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const [filtersOpen, setFiltersOpen] = useState(false)

  const query = toListQuery(search)
  const products = useQuery(productQueries.list(query))
  const categories = useQuery(productQueries.categories())

  /** Any filter change resets to page 1; only paging keeps the current page. */
  function patch(next: Partial<ProductSearch>, keepPage = false) {
    void navigate({
      search: (prev) => ({ ...prev, ...next, ...(keepPage ? {} : { page: undefined }) }),
      replace: true,
    })
  }

  const filterValue: FilterValues = {
    category: search.category,
    minPrice: search.minPrice,
    maxPrice: search.maxPrice,
  }

  const hasFilters =
    Boolean(search.q) ||
    Boolean(search.category) ||
    search.minPrice !== undefined ||
    search.maxPrice !== undefined

  const filtersPanel = (
    <ProductFilters
      categories={categories.data ?? []}
      categoriesLoading={categories.isPending}
      value={filterValue}
      onChange={(next) => patch(next)}
      onApplied={() => setFiltersOpen(false)}
    />
  )

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {search.q ? `Results for “${search.q}”` : (search.category ?? 'All products')}
        </h1>
        <p className="text-muted-foreground mt-1 text-sm" aria-live="polite">
          {products.isPending
            ? 'Loading…'
            : products.isError
              ? ' '
              : `${products.data.total} ${products.data.total === 1 ? 'product' : 'products'}`}
        </p>
      </header>

      <div className="flex flex-col gap-8 lg:flex-row lg:gap-10">
        <aside className="hidden w-56 shrink-0 lg:block">
          <h2 className="sr-only">Filters</h2>
          {filtersPanel}
        </aside>

        <div className="min-w-0 flex-1">
          <div className="mb-6 flex flex-wrap items-center gap-3">
            <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="sm" className="lg:hidden">
                  <SlidersHorizontal className="size-4" />
                  Filters
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-80 overflow-y-auto">
                <SheetHeader>
                  <SheetTitle className="text-left">Filters</SheetTitle>
                </SheetHeader>
                <div className="px-4 pb-8">{filtersPanel}</div>
              </SheetContent>
            </Sheet>

            <div className="ml-auto flex items-center gap-2">
              <label htmlFor="sort" className="text-muted-foreground text-sm">
                Sort
              </label>
              <Select
                value={query.sort}
                onValueChange={(value) => patch({ sort: value as ProductSort })}
              >
                <SelectTrigger id="sort" size="sm" className="w-45">
                  {/* Explicit children: Radix resolves the selected label only
                      after mount, so without this the control is blank in SSR. */}
                  <SelectValue>{SORT_LABELS[query.sort]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {productSortSchema.options.map((option) => (
                    <SelectItem key={option} value={option}>
                      {SORT_LABELS[option]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="mb-6">
            <ActiveFilterChips
              q={search.q}
              value={filterValue}
              onChange={(next) => patch(next)}
              onClearQuery={() => patch({ q: undefined })}
              onClearAll={() => void navigate({ search: {}, replace: true })}
            />
          </div>

          {products.isPending ? (
            <ProductGridSkeleton count={PAGE_SIZE} />
          ) : products.isError ? (
            <ErrorState error={products.error} onRetry={() => void products.refetch()} />
          ) : products.data.data.length === 0 ? (
            <EmptyState
              title="No products match those filters"
              description={
                hasFilters
                  ? 'Try widening the price range or clearing a filter.'
                  : 'There is nothing in the catalogue yet.'
              }
              action={
                hasFilters ? (
                  <Button
                    variant="outline"
                    onClick={() => void navigate({ search: {}, replace: true })}
                  >
                    Clear all filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5">
                {products.data.data.map((product, i) => (
                  <ProductCard key={product.id} product={product} priority={i < 6} />
                ))}
              </div>

              {/*
              <Pagination
                className="mt-12"
                page={products.data.page}
                pageSize={products.data.pageSize}
                total={products.data.total}
                onPageChange={(page) => patch({ page }, true)}
              />
              */}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
