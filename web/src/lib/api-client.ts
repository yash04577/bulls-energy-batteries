import type { ApiErrorCode } from '@store/shared'
import { ApiError } from './api-error'
import { getStoredToken } from './auth-storage'

/**
 * The one place that knows how to talk to the API.
 *
 * Built now but deliberately unused: Phase 1 services return mock data. In
 * Phase 3 only the service bodies change to call this — signatures, callers
 * and error handling all stay as they are.
 *
 * Base URL: `VITE_API_URL` in the browser, `API_URL_INTERNAL` during SSR, so
 * server-side loaders can reach the API over the internal network.
 */
export function getApiBaseUrl(): string {
  if (typeof window === 'undefined') {
    const internal = typeof process !== 'undefined' ? process.env.API_URL_INTERNAL : undefined
    return internal ?? import.meta.env?.VITE_API_URL ?? 'http://localhost:4000'
  }
  return import.meta.env?.VITE_API_URL ?? 'http://localhost:4000'
}

type QueryValue = string | number | boolean | undefined | null

export interface RequestOptions {
  /** Query string values. `undefined` and `null` entries are dropped. */
  query?: Record<string, QueryValue>
  /** JSON body. Ignored for GET. */
  body?: unknown
  /** Send as multipart instead of JSON (used by the image upload route). */
  formData?: FormData
  /** Skip the Authorization header even when a token is stored. */
  anonymous?: boolean
  signal?: AbortSignal
}

function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const url = new URL(path.replace(/^\//, ''), getApiBaseUrl().replace(/\/?$/, '/'))
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === '') continue
    url.searchParams.set(key, String(value))
  }
  return url.toString()
}

/**
 * Called on any 401 that is not the login endpoint itself, so an expired token
 * cannot leave the app in a half-signed-in state. Wired up by the auth
 * provider; kept as a hook here so this module has no React dependency.
 */
let onUnauthorized: (() => void) | null = null

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler
}

async function request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  const { query, body, formData, anonymous, signal } = options

  const headers: Record<string, string> = { Accept: 'application/json' }
  if (!formData && body !== undefined) headers['Content-Type'] = 'application/json'

  if (!anonymous) {
    const token = getStoredToken()
    if (token) headers.Authorization = `Bearer ${token}`
  }

  let response: Response
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      ...(formData ? { body: formData } : body !== undefined ? { body: JSON.stringify(body) } : {}),
      ...(signal ? { signal } : {}),
    })
  } catch (cause) {
    // Network failure, DNS, CORS, or the API still cold-starting.
    throw new ApiError('INTERNAL', 'Could not reach the server. Check your connection.', 0, cause)
  }

  if (response.status === 204) return undefined as T

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  if (!response.ok) {
    const envelope = payload as { error?: { code?: string; message?: string; details?: unknown } }
    const code = (envelope?.error?.code ?? 'INTERNAL') as ApiErrorCode
    const message = envelope?.error?.message ?? response.statusText

    if (response.status === 401 && !anonymous) onUnauthorized?.()

    throw new ApiError(code, message, response.status, envelope?.error?.details)
  }

  // Success envelopes are `{ data }`; paginated ones carry page metadata
  // alongside it, so those are returned whole.
  const envelope = payload as Record<string, unknown>
  if (envelope && 'page' in envelope && 'total' in envelope) return envelope as T
  return (envelope?.data ?? null) as T
}

export const apiClient = {
  get: <T>(path: string, options?: RequestOptions) => request<T>('GET', path, options),
  post: <T>(path: string, options?: RequestOptions) => request<T>('POST', path, options),
  put: <T>(path: string, options?: RequestOptions) => request<T>('PUT', path, options),
  patch: <T>(path: string, options?: RequestOptions) => request<T>('PATCH', path, options),
  delete: <T>(path: string, options?: RequestOptions) => request<T>('DELETE', path, options),
}
