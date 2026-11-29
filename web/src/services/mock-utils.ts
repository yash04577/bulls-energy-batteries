/**
 * Phase 1 mock plumbing. Deleted in Phase 3 when the service bodies start
 * calling `apiClient` instead.
 */

/** Artificial latency so loading states are real, not theoretical. */
export function mockDelay(minMs = 300, maxMs = 600): Promise<void> {
  const ms = minMs + Math.random() * (maxMs - minMs)
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** Paginate an already-filtered array the way the API does. */
export function paginate<T>(rows: T[], page: number, pageSize: number) {
  const start = (page - 1) * pageSize
  return {
    data: rows.slice(start, start + pageSize),
    page,
    pageSize,
    total: rows.length,
  }
}

/** Case-insensitive "does any of this text contain the needle" match. */
export function matchesQuery(needle: string | undefined, ...haystacks: string[]): boolean {
  if (!needle) return true
  const q = needle.trim().toLowerCase()
  if (!q) return true
  return haystacks.some((h) => h.toLowerCase().includes(q))
}

/** Mongo-ish 24-char hex id for records the mocks create at runtime. */
export function newMockId(): string {
  const hex = '0123456789abcdef'
  let id = ''
  for (let i = 0; i < 24; i += 1) id += hex[Math.floor(Math.random() * 16)]
  return id
}

export function nowIso(): string {
  return new Date().toISOString()
}
