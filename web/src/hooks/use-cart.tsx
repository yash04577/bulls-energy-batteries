import { useSyncExternalStore } from 'react'
import { useQuery } from '@tanstack/react-query'
import { SELLER, computeOrderTax, type CartItem, type Product } from '@store/shared'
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
export function useCartLines(options: { placeOfSupplyState?: string } = {}) {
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

  /**
   * The tax the order will be charged, computed with the **same function the
   * API uses** (`computeOrderTax` in `@store/shared`), from the same prices
   * and rates. That is what makes the figure shown here and the figure the
   * card is charged the same number rather than two independent guesses.
   *
   * Until an address is entered there is no place of supply, so the cart falls
   * back to the seller's own state. The split between CGST+SGST and IGST
   * depends on that, but the **total** does not — so the headline figure is
   * right from the cart page onward, and only the breakdown firms up at
   * checkout. `splitTax` on `OrderTotals` is what keeps the cart from showing
   * a split it cannot yet know.
   *
   * Display only, as ever: `POST /orders` recomputes everything from database
   * prices and ignores whatever the client believes (CLAUDE.md section 5).
   */
  const tax = computeOrderTax({
    lines: lines.map((line) => ({
      price: line.product.price,
      quantity: line.quantity,
      gstRate: line.product.gstRate,
    })),
    placeOfSupplyState: options.placeOfSupplyState ?? SELLER.stateName,
  })

  return {
    lines,
    missing,
    /** The tax breakdown, for `OrderTotals`. */
    tax,
    /** Net sum of the lines, in rupees, before GST. */
    subtotal: tax.subtotal,
    /**
     * What the customer will actually pay, in whole rupees: the net subtotal
     * plus GST, rounded. There is no shipping charge in the MVP.
     */
    amount: tax.amount,
    /** Lines whose product is inactive or out of stock — these block checkout. */
    unavailable: lines.filter((line) => !line.product.isActive || !line.product.inStock),
    isLoading: ids.length > 0 && query.isPending,
    isError: query.isError,
  }
}
