/**
 * Deterministic, valid-looking Mongo ObjectIds for mock data.
 *
 * Phase 1 mocks must be shaped *exactly* like the real API responses, and the
 * real API returns 24-character hex ids — so these have to satisfy `idSchema`
 * too. Ids are derived from a counter rather than randomised, so SSR and
 * client renders agree and the data is stable across reloads.
 */
function objectId(prefix: string, n: number): string {
  const id = prefix + String(n).padStart(24 - prefix.length, '0')
  if (!/^[0-9a-f]{24}$/.test(id)) {
    throw new Error(`Mock id "${id}" is not a valid 24-char hex ObjectId`)
  }
  return id
}

export const productId = (n: number) => objectId('65a1c0de', n)
export const userId = (n: number) => objectId('65a1babe', n)
export const orderId = (n: number) => objectId('65a10a11', n)
export const addressId = (n: number) => objectId('65a1add4', n)

/** Stable ISO timestamps, counted backwards from a fixed date. */
const EPOCH = Date.UTC(2026, 9, 1, 9, 0, 0) // 2026-10-01T09:00:00Z

export function daysAgo(days: number): string {
  return new Date(EPOCH - days * 24 * 60 * 60 * 1000).toISOString()
}
