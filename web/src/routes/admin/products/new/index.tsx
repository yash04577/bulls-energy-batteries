import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft } from 'lucide-react'
import type { CreateProductRequest } from '@store/shared'
import { ProductForm } from '@/components/admin/ProductForm'
import { useToast } from '@/hooks/use-toast'
import { productQueries } from '@/lib/queries'
import { adminService } from '@/services'
import { errorMessage } from '@/lib/api-error'
import { SITE_NAME } from '@/lib/seo'

export const Route = createFileRoute('/admin/products/new/')({
  head: () => ({ meta: [{ title: `New product — Admin — ${SITE_NAME}` }] }),
  component: NewProductPage,
})

function NewProductPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const categories = useQuery(productQueries.categories())

  async function onSubmit(body: CreateProductRequest) {
    try {
      const created = await adminService.createProduct(body)
      await queryClient.invalidateQueries({ queryKey: ['admin', 'products'] })
      await queryClient.invalidateQueries({ queryKey: ['products'] })
      await queryClient.invalidateQueries({ queryKey: ['categories'] })
      toast({ title: 'Product created', description: created.name, variant: 'success' })
      await navigate({ to: '/admin/products' })
    } catch (caught) {
      // Surfaced inline by the form, and as a toast for the slug clash.
      toast({ title: 'Could not create', description: errorMessage(caught), variant: 'error' })
      // Rethrown so the form shows it inline; `cause` keeps the original.
      throw new Error(errorMessage(caught), { cause: caught })
    }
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

      <h1 className="mb-8 text-2xl font-semibold tracking-tight">New product</h1>

      <ProductForm
        categories={categories.data ?? []}
        onSubmit={onSubmit}
        submitLabel="Create product"
      />
    </div>
  )
}
