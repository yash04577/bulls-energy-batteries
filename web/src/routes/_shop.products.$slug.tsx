import { createFileRoute } from '@tanstack/react-router'
import { PagePlaceholder } from '@/components/PagePlaceholder'

export const Route = createFileRoute('/_shop/products/$slug')({
  component: () => (
    <PagePlaceholder
      title="Product detail"
      task="task 1.3"
      description="Gallery, price, add to cart, related products and JSON-LD."
    />
  ),
})
