/**
 * @store/shared — the API contract shared by @store/api and @store/web.
 *
 * Phase 1 (task 1.1) fills this in with the real Zod schemas and types for
 * User, Address, Product, CartItem, Order, SupportMessage and every
 * request/response body. For now it only holds the response envelope
 * described in CLAUDE.md section 5 plus the /health shape.
 */
export * from './envelope'
export * from './health'
