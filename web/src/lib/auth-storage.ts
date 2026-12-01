import type { User } from '@store/shared'

/**
 * The single JWT lives in localStorage (CLAUDE.md section 5 — no cookies, no
 * refresh tokens in the MVP). The cached user alongside it is only there to
 * avoid a blank header on first paint; `/auth/me` remains the source of truth.
 *
 * Every access is guarded: localStorage throws in private mode and does not
 * exist at all during SSR.
 */
const TOKEN_KEY = 'store.auth.token'
const USER_KEY = 'store.auth.user'

/*
 * The token is exposed as an external store so React can read it with
 * `useSyncExternalStore`: the server snapshot is always null, the client
 * snapshot is whatever is in localStorage, and the swap after hydration is
 * handled for us. Other tabs signing in or out arrive via the storage event.
 */
const listeners = new Set<() => void>()

function emit(): void {
  for (const listener of [...listeners]) listener()
}

function onStorage(event: StorageEvent): void {
  if (event.key === TOKEN_KEY) emit()
}

export function subscribeAuth(listener: () => void): () => void {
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

/** SSR has no localStorage, so it always renders as signed out. */
export function getServerTokenSnapshot(): string | null {
  return null
}

/*
 * "Has this render been able to look at localStorage yet?"
 *
 * The token snapshot alone cannot answer that: `null` means both "signed out"
 * and "we are still on the server's snapshot". Those have to be told apart,
 * because a route guard that reads the second one as the first redirects a
 * signed-in user to /login the moment they load a guarded page directly.
 *
 * Read through `useSyncExternalStore` with the same subscription, so React
 * swaps false → true in the same pass that swaps in the real token.
 */
export function getReadySnapshot(): boolean {
  return true
}

export function getServerReadySnapshot(): boolean {
  return false
}

function safeGet(key: string): string | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSet(key: string, value: string): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Private mode or storage full — the app still works for this session.
  }
}

function safeRemove(key: string): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(key)
  } catch {
    // ignore
  }
}

export function getStoredToken(): string | null {
  return safeGet(TOKEN_KEY)
}

export function getStoredUser(): User | null {
  const raw = safeGet(USER_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as User
  } catch {
    safeRemove(USER_KEY)
    return null
  }
}

export function storeSession(token: string, user: User): void {
  safeSet(TOKEN_KEY, token)
  safeSet(USER_KEY, JSON.stringify(user))
  emit()
}

export function storeUser(user: User): void {
  safeSet(USER_KEY, JSON.stringify(user))
}

export function clearSession(): void {
  safeRemove(TOKEN_KEY)
  safeRemove(USER_KEY)
  emit()
}
