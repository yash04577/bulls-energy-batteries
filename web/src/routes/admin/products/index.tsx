import { useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Package, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import type { Product } from '@store/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { TableSkeleton } from '@/components/Skeletons'
import { Pagination } from '@/components/Pagination'
import { useToast } from '@/hooks/use-toast'
import { adminService } from '@/services'
import { errorMessage } from '@/lib/api-error'
import { formatDate, formatPrice } from '@/lib/format'
import { SITE_NAME } from '@/lib/seo'

const PAGE_SIZE = 20

interface ProductSearch {
  q?: string
  page?: number
}

export const Route = createFileRoute('/admin/products/')({
  head: () => ({ meta: [{ title: `Products — Admin — ${SITE_NAME}` }] }),
  validateSearch: (search: Record<string, unknown>): ProductSearch => {
    const out: ProductSearch = {}
    const q = search.q === undefined || search.q === null ? '' : String(search.q).trim()
    if (q) out.q = q
    const page = Number(search.page)
    if (Number.isInteger(page) && page > 1) out.page = page
    return out
  },
  component: AdminProductsPage,
})

function AdminProductsPage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [deleting, setDeleting] = useState<Product | null>(null)

  const page = search.page ?? 1

  const products = useQuery({
    queryKey: ['admin', 'products', search.q ?? '', page],
    queryFn: () =>
      adminService.listProducts({
        ...(search.q ? { q: search.q } : {}),
        sort: 'newest',
        page,
        pageSize: PAGE_SIZE,
      }),
  })

  const remove = useMutation({
    mutationFn: (id: string) => adminService.deleteProduct(id),
    onSuccess: async () => {
      toast({ title: 'Product deleted', variant: 'success' })
      setDeleting(null)
      await queryClient.invalidateQueries({ queryKey: ['admin', 'products'] })
      // The storefront lists are now stale too.
      await queryClient.invalidateQueries({ queryKey: ['products'] })
    },
    onError: (error) =>
      toast({ title: 'Could not delete', description: errorMessage(error), variant: 'error' }),
  })

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Products</h1>
          <p className="text-muted-foreground mt-1 text-sm" aria-live="polite">
            {products.isPending
              ? 'Loading…'
              : products.isError
                ? ' '
                : `${products.data.total} ${products.data.total === 1 ? 'product' : 'products'}`}
          </p>
        </div>
        <Button asChild>
          <Link to="/admin/products/new">
            <Plus className="size-4" />
            New product
          </Link>
        </Button>
      </header>

      <form
        role="search"
        className="mt-6 max-w-sm"
        onSubmit={(event) => {
          event.preventDefault()
          const value = String(new FormData(event.currentTarget).get('q') ?? '').trim()
          void navigate({ search: value ? { q: value } : {}, replace: true })
        }}
      >
        <label htmlFor="admin-product-search" className="sr-only">
          Search products
        </label>
        <div className="relative">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            id="admin-product-search"
            name="q"
            type="search"
            placeholder="Search by name, slug or category"
            defaultValue={search.q ?? ''}
            className="pl-9"
          />
        </div>
      </form>

      <div className="mt-6">
        {products.isPending ? (
          <TableSkeleton rows={8} columns={5} />
        ) : products.isError ? (
          <ErrorState error={products.error} onRetry={() => void products.refetch()} />
        ) : products.data.data.length === 0 ? (
          <EmptyState
            icon={Package}
            title={search.q ? 'No products match that search' : 'No products yet'}
            action={
              search.q ? (
                <Button
                  variant="outline"
                  onClick={() => void navigate({ search: {}, replace: true })}
                >
                  Clear search
                </Button>
              ) : (
                <Button asChild>
                  <Link to="/admin/products/new">Add your first product</Link>
                </Button>
              )
            }
          />
        ) : (
          <>
            {/* Horizontal scroll keeps every column reachable on a tablet
                rather than squashing them into unreadable slivers. */}
            <div className="overflow-x-auto rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-64">Product</TableHead>
                    <TableHead className="hidden md:table-cell">Category</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="hidden lg:table-cell">Added</TableHead>
                    <TableHead className="w-24 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {products.data.data.map((product) => (
                    <TableRow key={product.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="bg-muted size-10 shrink-0 overflow-hidden rounded">
                            {product.images[0] ? (
                              <img
                                src={product.images[0].url}
                                alt=""
                                className="size-full object-cover"
                                loading="lazy"
                              />
                            ) : null}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-medium">{product.name}</p>
                            <p className="text-muted-foreground truncate font-mono text-xs">
                              {product.slug}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground hidden md:table-cell">
                        {product.category}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatPrice(product.price)}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {!product.isActive ? (
                            <Badge variant="secondary">Inactive</Badge>
                          ) : product.inStock ? (
                            <Badge variant="outline">In stock</Badge>
                          ) : (
                            <Badge variant="destructive">Out of stock</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground hidden lg:table-cell">
                        {formatDate(product.createdAt)}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button asChild variant="ghost" size="icon-sm">
                            <Link
                              to="/admin/products/$id"
                              params={{ id: product.id }}
                              aria-label={`Edit ${product.name}`}
                            >
                              <Pencil className="size-4" />
                            </Link>
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Delete ${product.name}`}
                            onClick={() => setDeleting(product)}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <Pagination
              className="mt-8"
              page={products.data.page}
              pageSize={products.data.pageSize}
              total={products.data.total}
              onPageChange={(next) =>
                void navigate({
                  search: (prev) => ({ ...prev, page: next > 1 ? next : undefined }),
                  replace: true,
                })
              }
            />
          </>
        )}
      </div>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this product?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting
                ? `“${deleting.name}” will be removed from the catalogue. Orders that already contain it keep their own copy and are unaffected. To hide it without deleting, switch it to inactive instead.`
                : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={remove.isPending}
              onClick={() => deleting && remove.mutate(deleting.id)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
