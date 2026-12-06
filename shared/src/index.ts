/**
 * @store/shared — the API contract shared by @store/api and @store/web.
 *
 * Every request body, query string and response shape the API speaks is
 * defined here once, as a Zod schema with its inferred type. The API validates
 * with these schemas; the web app types its services with them. The routes
 * themselves are documented in ./API.md.
 */
export * from './envelope'
export * from './health'
export * from './common'
export * from './gst'
export * from './address'
export * from './user'
export * from './product'
export * from './cart'
export * from './order'
export * from './auth'
export * from './payment'
export * from './support'
export * from './profile'
