/**
 * Which order this tab just placed.
 *
 * The confirmation page clears the cart once an order reads `paid`, but it
 * must only do that for a purchase that just happened here — otherwise
 * reopening an old confirmation link, or sharing one, would wipe a cart that
 * has nothing to do with it.
 *
 * Deliberately module state and not localStorage: it should not survive a
 * reload. After a reload there is no purchase in progress to finish, and the
 * cart was either already cleared or should be left alone.
 */
let justPlacedOrderId: string | null = null

export function markOrderPlaced(orderId: string): void {
  justPlacedOrderId = orderId
}

export function wasPlacedInThisSession(orderId: string): boolean {
  return justPlacedOrderId === orderId
}

export function forgetPlacedOrder(): void {
  justPlacedOrderId = null
}
