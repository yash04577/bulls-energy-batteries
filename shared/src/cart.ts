import { z } from 'zod'
import { idSchema } from './common'

export const MAX_CART_QUANTITY = 99

/**
 * The only cart shape that is ever persisted or sent to the server.
 *
 * The cart lives in localStorage (CLAUDE.md section 5) and at checkout the
 * client sends nothing but these pairs plus the address — the server looks up
 * every price itself and never trusts a client-supplied price or total.
 */
export const cartItemSchema = z.object({
  productId: idSchema,
  quantity: z.number().int().min(1).max(MAX_CART_QUANTITY),
})

export type CartItem = z.infer<typeof cartItemSchema>

export const cartSchema = z.array(cartItemSchema).max(50)

export type Cart = z.infer<typeof cartSchema>
