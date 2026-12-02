import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import type {
  AuthResponse,
  LoginRequest,
  SignupChallenge,
  SignupRequest,
  User,
  VerifyEmailRequest,
} from '@store/shared'
import { authService } from '@/services/auth-service'
import { setUnauthorizedHandler } from '@/lib/api-client'
import { isApiError } from '@/lib/api-error'
import {
  clearSession,
  getReadySnapshot,
  getServerReadySnapshot,
  getServerTokenSnapshot,
  getStoredToken,
  getStoredUser,
  storeSession,
  storeUser,
  subscribeAuth,
} from '@/lib/auth-storage'

/**
 * Client-side auth state, backed by the single JWT in localStorage
 * (CLAUDE.md section 5).
 *
 * The token itself is read through `useSyncExternalStore`, so SSR renders as
 * signed out and the client picks up the stored token right after hydration
 * without a mismatch. The effect below only does the async `/auth/me`
 * verification — it never sets state synchronously.
 */
export type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

interface AuthContextValue {
  status: AuthStatus
  user: User | null
  isAdmin: boolean
  login: (body: LoginRequest) => Promise<AuthResponse>
  /** Step one: emails a code. Signs nobody in — there is no account yet. */
  signup: (body: SignupRequest) => Promise<SignupChallenge>
  /** Step two: creates the account and starts the session. */
  verifyEmail: (body: VerifyEmailRequest) => Promise<AuthResponse>
  logout: () => void
  /** Replace the cached user after a profile or address change. */
  setUser: (user: User) => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

/** The result of verifying one specific token against `/auth/me`. */
type Verification =
  { token: string; outcome: 'valid'; user: User } | { token: string; outcome: 'invalid' }

export function AuthProvider({ children }: { children: ReactNode }) {
  const token = useSyncExternalStore(subscribeAuth, getStoredToken, getServerTokenSnapshot)
  // False until the client has actually read localStorage — see auth-storage.
  const ready = useSyncExternalStore(subscribeAuth, getReadySnapshot, getServerReadySnapshot)
  const [verification, setVerification] = useState<Verification | null>(null)

  // Verify whichever token is currently stored. Every setState here happens in
  // an async callback, after the effect body has returned.
  useEffect(() => {
    if (!token) return
    if (verification?.token === token) return

    let cancelled = false

    authService
      .me()
      .then((user) => {
        if (cancelled) return
        storeUser(user)
        setVerification({ token, outcome: 'valid', user })
      })
      .catch((error: unknown) => {
        if (cancelled) return

        /*
         * Only a 401 means the token is actually no good. A 429, a 500 or a
         * dropped connection means we could not ask — and signing someone
         * out because the API was briefly busy loses their session for no
         * reason. The cached user carries them through; the API re-checks
         * every request anyway, so nothing is trusted that should not be.
         */
        if (!isApiError(error) || error.status !== 401) {
          const cached = getStoredUser()
          if (cached) {
            setVerification({ token, outcome: 'valid', user: cached })
            return
          }
        }

        setVerification({ token, outcome: 'invalid' })
        clearSession()
      })

    return () => {
      cancelled = true
    }
  }, [token, verification])

  const logout = useCallback(() => {
    clearSession()
    setVerification(null)
  }, [])

  // A 401 from any request means the token is gone or expired.
  useEffect(() => {
    setUnauthorizedHandler(logout)
    return () => setUnauthorizedHandler(null)
  }, [logout])

  const login = useCallback(async (body: LoginRequest) => {
    const result = await authService.login(body)
    setVerification({ token: result.token, outcome: 'valid', user: result.user })
    storeSession(result.token, result.user)
    return result
  }, [])

  /*
   * Signup no longer starts a session: it only asks for a code to be sent.
   * The session begins at `verifyEmail`, which is the request that creates
   * the account.
   */
  const signup = useCallback((body: SignupRequest) => authService.signup(body), [])

  const verifyEmail = useCallback(async (body: VerifyEmailRequest) => {
    const result = await authService.verifyEmail(body)
    setVerification({ token: result.token, outcome: 'valid', user: result.user })
    storeSession(result.token, result.user)
    return result
  }, [])

  const setUser = useCallback((next: User) => {
    storeUser(next)
    setVerification((current) =>
      current?.outcome === 'valid' ? { ...current, user: next } : current,
    )
  }, [])

  const value = useMemo<AuthContextValue>(() => {
    const current = verification?.token === token ? verification : null
    const user = current?.outcome === 'valid' ? current.user : null

    /*
     * `!ready` is 'loading', not 'anonymous'. On the first client render the
     * token snapshot is still the server's `null`, and calling that anonymous
     * makes route guards bounce a signed-in user to /login before
     * localStorage has been read.
     */
    const status: AuthStatus = !ready
      ? 'loading'
      : !token
        ? 'anonymous'
        : current === null
          ? 'loading'
          : current.outcome === 'valid'
            ? 'authenticated'
            : 'anonymous'

    return {
      status,
      user,
      isAdmin: user?.role === 'admin',
      login,
      signup,
      verifyEmail,
      logout,
      setUser,
    }
  }, [ready, token, verification, login, signup, verifyEmail, logout, setUser])

  return <AuthContext value={value}>{children}</AuthContext>
}

export function useAuth(): AuthContextValue {
  const context = use(AuthContext)
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>')
  return context
}
