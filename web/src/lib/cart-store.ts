import { MAX_CART_QUANTITY, type CartItem } from '@store/shared'

/**
 * The cart as an external store, read through `useSyncExternalStore`.
 *
 * It holds nothing but `{ productId, quantity }` (CLAUDE.md section 5) — no
 * prices, because the server computes the total from DB prices at checkout.
 *
 * Why an external store rather than state hydrated in an effect: localStorage
 * does not exist during SSR, so the server snapshot is empty and the client
 * snapshot is the real cart. `useSyncExternalStore` is built for exactly that
 * split and swaps to the client value straight after hydration, with no
 * mismatch and no cascading render.
 */
const CART_KEY = 'store.cart'

/** Stable empty reference — returning a fresh `[]` each call would loop. */
const EMPTY: readonly CartItem[] = Object.freeze([])

let cache: readonly CartItem[] | null = null
const listeners = new Set<() => void>()

function parseCart(): readonly CartItem[] {
  if (typeof window === 'undefined') return EMPTY
  try {
    const raw = window.localStorage.getItem(CART_KEY)
    if (!raw) return EMPTY
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return EMPTY

    // Drop anything malformed rather than letting it crash a page later.
    const items = parsed.filter(
      (item): item is CartItem =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as CartItem).productId === 'string' &&
        Number.isInteger((item as CartItem).quantity) &&
        (item as CartItem).quantity > 0,
    )
    return items.length > 0 ? items : EMPTY
  } catch {
    return EMPTY
  }
}

function persist(items: readonly CartItem[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(CART_KEY, JSON.stringify(items))
  } catch {
    // Private mode or storage full — the cart still works for this session.
  }
}

function emit(): void {
  for (const listener of [...listeners]) listener()
}

function onStorage(event: StorageEvent): void {
  // Another tab changed the cart.
  if (event.key === CART_KEY) {
    cache = null
    emit()
  }
}

export function subscribeCart(listener: () => void): () => void {
  listeners.add(listener)
  if (listeners.size === 1 && typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage)
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0 && typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage)
    }
  }
}

export function getCartSnapshot(): readonly CartItem[] {
  if (cache === null) cache = parseCart()
  return cache
}

/** SSR always renders an empty cart; the client fills it in after hydration. */
export function getCartServerSnapshot(): readonly CartItem[] {
  return EMPTY
}

function commit(next: readonly CartItem[]): void {
  cache = next.length > 0 ? next : EMPTY
  persist(cache)
  emit()
}

export const cartStore = {
  add(productId: string, quantity = 1): void {
    const current = getCartSnapshot()
    const existing = current.find((item) => item.productId === productId)

    if (!existing) {
      commit([...current, { productId, quantity: Math.min(quantity, MAX_CART_QUANTITY) }])
      return
    }

    commit(
      current.map((item) =>
        item.productId === productId
          ? { ...item, quantity: Math.min(item.quantity + quantity, MAX_CART_QUANTITY) }
          : item,
      ),
    )
  },

  update(productId: string, quantity: number): void {
    const current = getCartSnapshot()
    if (quantity <= 0) {
      commit(current.filter((item) => item.productId !== productId))
      return
    }
    commit(
      current.map((item) =>
        item.productId === productId
          ? { ...item, quantity: Math.min(quantity, MAX_CART_QUANTITY) }
          : item,
      ),
    )
  },

  remove(productId: string): void {
    commit(getCartSnapshot().filter((item) => item.productId !== productId))
  },

  clear(): void {
    commit(EMPTY)
  },
}
