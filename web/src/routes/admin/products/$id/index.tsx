import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, ExternalLink } from 'lucide-react'
import type { CreateProductRequest } from '@store/shared'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { ProductForm } from '@/components/admin/ProductForm'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import { productQueries } from '@/lib/queries'
import { adminService } from '@/services'
import { errorMessage, isApiError } from '@/lib/api-error'
import { SITE_NAME } from '@/lib/seo'

export const Route = createFileRoute('/admin/products/$id/')({
  head: () => ({ meta: [{ title: `Edit product — Admin — ${SITE_NAME}` }] }),
  component: EditProductPage,
})

function EditProductPage() {
  const { id } = Route.useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { toast } = useToast()

  const product = useQuery({
    queryKey: ['admin', 'products', 'detail', id],
    queryFn: () => adminService.getProduct(id),
    retry: false,
  })
  const categories = useQuery(productQueries.categories())

  async function onSubmit(body: CreateProductRequest) {
    try {
      const updated = await adminService.updateProduct(id, body)
      await queryClient.invalidateQueries({ queryKey: ['admin', 'products'] })
      await queryClient.invalidateQueries({ queryKey: ['products'] })
      await queryClient.invalidateQueries({ queryKey: ['categories'] })
      toast({ title: 'Product saved', description: updated.name, variant: 'success' })
      await navigate({ to: '/admin/products' })
    } catch (caught) {
      toast({ title: 'Could not save', description: errorMessage(caught), variant: 'error' })
      // Rethrown so the form shows it inline; `cause` keeps the original.
      throw new Error(errorMessage(caught), { cause: caught })
    }
  }

  if (product.isPending) {
    return (
      <div className="flex max-w-2xl flex-col gap-6">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    )
  }

  if (product.isError) {
    if (isApiError(product.error) && product.error.status === 404) {
      return (
        <EmptyState
          title="That product no longer exists"
          description="It may have been deleted by someone else."
          action={
            <Button asChild>
              <Link to="/admin/products">Back to products</Link>
            </Button>
          }
        />
      )
    }
    return <ErrorState error={product.error} onRetry={() => void product.refetch()} />
  }

  return (
    <div>
      <Link
        to="/admin/products"
        className="text-muted-foreground hover:text-foreground mb-6 inline-flex items-center text-sm transition-colors"
      >
        <ChevronLeft className="mr-1 size-4" />
        Products
      </Link>

      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Edit product</h1>
        {product.data.isActive ? (
          <Button asChild variant="outline" size="sm">
            <Link to="/products/$slug" params={{ slug: product.data.slug }} target="_blank">
              View on storefront
              <ExternalLink className="size-4" />
            </Link>
          </Button>
        ) : null}
      </div>

      <ProductForm
        product={product.data}
        categories={categories.data ?? []}
        onSubmit={onSubmit}
        submitLabel="Save changes"
      />
    </div>
  )
}
