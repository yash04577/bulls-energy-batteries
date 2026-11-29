import type { Order, Product, User } from '@store/shared'
import { mockOrders, mockProducts, mockUsers } from '@/mocks'

/**
 * A mutable in-memory copy of the mock data, so Phase 1 writes (placing an
 * order, editing a product, saving an address) are visible on the next read
 * and the UI can be clicked through end to end.
 *
 * It resets on reload — that is fine and expected for Phase 1. Phase 3 deletes
 * this file along with the rest of the mock plumbing.
 */
export const db = {
  products: mockProducts.map((p) => ({ ...p })) as Product[],
  users: mockUsers.map((u) => ({ ...u, addresses: [...u.addresses] })) as User[],
  orders: mockOrders.map((o) => ({ ...o })) as Order[],
}

export function findProductById(id: string): Product | undefined {
  return db.products.find((p) => p.id === id)
}

export function findProductBySlug(slug: string): Product | undefined {
  return db.products.find((p) => p.slug === slug)
}

export function findUserByEmail(email: string): User | undefined {
  const needle = email.trim().toLowerCase()
  return db.users.find((u) => u.email === needle)
}

export function findUserById(id: string): User | undefined {
  return db.users.find((u) => u.id === id)
}

export function replaceUser(updated: User): User {
  const index = db.users.findIndex((u) => u.id === updated.id)
  if (index >= 0) db.users[index] = updated
  return updated
}
