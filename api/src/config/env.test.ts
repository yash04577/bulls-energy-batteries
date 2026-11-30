import { describe, expect, it } from 'vitest'
import { webOrigins } from './env'

describe('webOrigins', () => {
  it('is a list of origins with no trailing slashes', () => {
    // A browser's Origin header never carries a trailing slash, so one here
    // would silently block every cross-origin request.
    for (const origin of webOrigins) {
      expect(origin).not.toMatch(/\/$/)
      expect(origin).toBe(origin.trim())
    }
    expect(webOrigins.length).toBeGreaterThan(0)
  })
})
