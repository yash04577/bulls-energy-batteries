/**
 * Phase 1 mock data.
 *
 * Shaped exactly like the real API responses, using the same types from
 * `@store/shared`. Only `web/src/services/*` may read these — components never
 * import mocks directly, so Phase 3 changes service bodies and nothing else.
 */
export * from './ids'
export * from './products'
export * from './users'
export * from './orders'
