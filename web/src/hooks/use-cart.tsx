import { useSyncExternalStore } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { CartItem, Product } from '@store/shared'
import { cartStore, getCartServerSnapshot, getCartSnapshot, subscribeCart } from '@/lib/cart-store'
import { productService } from '@/services/product-service'

/**
 * Reads the localStorage cart. No provider needed — the store lives in
 * `lib/cart-store.ts` and every component subscribes to it directly.
 */
export function useCart() {
  const items = useSyncExternalStore(subscribeCart, getCartSnapshot, getCartServerSnapshot)

  return {
    items: items as readonly CartItem[],
    /** Total units across all lines, for the header badge. */
    count: items.reduce((sum, item) => sum + item.quantity, 0),
    quantityOf: (productId: string) =>
      items.find((item) => item.productId === productId)?.quantity ?? 0,
    add: cartStore.add,
    update: cartStore.update,
    remove: cartStore.remove,
    clear: cartStore.clear,
  }
}

export interface CartLine {
  product: Product
  quantity: number
  /** price × quantity, in rupees. Display only — the server recomputes it. */
  lineTotal: number
}

/**
 * Resolves cart lines to real products, so the cart and checkout can show
 * names and prices. Products that no longer exist drop out of the result,
 * which is how a deleted product leaves a stale cart.
 */
export function useCartLines() {
  const { items } = useCart()
  const ids = items.map((item) => item.productId)

  const query = useQuery({
    queryKey: ['cart-products', [...ids].sort()],
    queryFn: () => productService.listByIds(ids),
    enabled: ids.length > 0,
  })

  const products = query.data ?? []
  const loaded = query.isSuccess

  const lines: CartLine[] = items.flatMap((item) => {
    const product = products.find((p) => p.id === item.productId)
    if (!product) return []
    return [{ product, quantity: item.quantity, lineTotal: product.price * item.quantity }]
  })

  /**
   * Ids still in the cart whose product no longer exists — deleted since it
   * was added. Only meaningful once the lookup has actually succeeded, or
   * every id would look missing while loading.
   */
  const missing = loaded
    ? items.filter((item) => !products.some((p) => p.id === item.productId)).map((i) => i.productId)
    : []

  return {
    lines,
    missing,
    /**
     * Sum of the lines, in rupees. There is no shipping charge in the MVP.
     *
     * Display only: `POST /orders` recomputes the total from DB prices and
     * ignores anything the client sends (CLAUDE.md section 5).
     */
    amount: lines.reduce((sum, line) => sum + line.lineTotal, 0),
    /** Lines whose product is inactive or out of stock — these block checkout. */
    unavailable: lines.filter((line) => !line.product.isActive || !line.product.inStock),
    isLoading: ids.length > 0 && query.isPending,
    isError: query.isError,
  }
}
