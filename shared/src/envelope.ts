import { z } from 'zod'

/** Success responses are always `{ data: ... }`. */
export interface ApiSuccess<T> {
  data: T
}

/** Paginated list responses. */
export interface ApiPaginated<T> {
  data: T[]
  page: number
  pageSize: number
  total: number
}

/** Error responses are always `{ error: { code, message, details? } }`. */
export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
})

export type ApiError = z.infer<typeof apiErrorSchema>

/** Error codes used across the API. Extended as routes are added. */
export const API_ERROR_CODES = [
  'BAD_REQUEST',
  'UNAUTHORIZED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'RATE_LIMITED',
  'INTERNAL',
] as const

export type ApiErrorCode = (typeof API_ERROR_CODES)[number]
