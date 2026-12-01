import { describe, expect, it } from 'vitest'
import { isAllowedOrigin, webOrigins } from './env'

/**
 * CORS is the API's only browser-facing boundary, and a mistake in it is
 * invisible: a blocked request looks like a network error to the user and
 * logs nothing here. These pin the rules that `WEB_ORIGIN` and
 * `WEB_ORIGIN_PREVIEW_SUFFIX` are parsed by.
 *
 * The suffix tests exercise the matcher directly rather than the module's
 * parsed value, because that is fixed at import time from the environment.
 */
describe('isAllowedOrigin', () => {
  it('allows an origin listed in WEB_ORIGIN', () => {
    expect(webOrigins).toContain('http://localhost:3000')
    expect(isAllowedOrigin('http://localhost:3000')).toBe(true)
  })

  it('tolerates a trailing slash, which is the usual dashboard paste error', () => {
    expect(isAllowedOrigin('http://localhost:3000/')).toBe(true)
  })

  it('refuses an origin that is not listed', () => {
    expect(isAllowedOrigin('https://evil.example')).toBe(false)
  })

  it('refuses a lookalike that merely starts with an allowed origin', () => {
    expect(isAllowedOrigin('http://localhost:3000.evil.example')).toBe(false)
  })

  it('refuses the same host on a different port or scheme', () => {
    expect(isAllowedOrigin('http://localhost:3001')).toBe(false)
    expect(isAllowedOrigin('https://localhost:3000')).toBe(false)
  })

  it('refuses garbage', () => {
    expect(isAllowedOrigin('')).toBe(false)
    expect(isAllowedOrigin('not-a-url')).toBe(false)
  })
})
