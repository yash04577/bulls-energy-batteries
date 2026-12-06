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

/** Errors are always `{ error: { code, message, details? } }`. */
export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
})

export type ApiError = z.infer<typeof apiErrorSchema>

/**
 * Every error code the API can return. The web app maps these to
 * human-friendly messages, so adding a route means adding its codes here.
 */
export const API_ERROR_CODES = [
  // generic
  'BAD_REQUEST',
  'VALIDATION_ERROR',
  'UNAUTHORIZED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'RATE_LIMITED',
  'INTERNAL',

  // auth
  'INVALID_CREDENTIALS',
  'EMAIL_TAKEN',
  'INVALID_TOKEN',
  'TOKEN_EXPIRED',

  // signup email verification
  'OTP_INVALID',
  'OTP_EXPIRED',
  'OTP_ATTEMPTS_EXCEEDED',
  'NO_PENDING_SIGNUP',
  'OTP_RESEND_TOO_SOON',
  'EMAIL_SEND_FAILED',

  // catalog
  'SLUG_TAKEN',
  'PRODUCT_INACTIVE',
  'OUT_OF_STOCK',

  // uploads
  'FILE_TOO_LARGE',
  'UNSUPPORTED_FILE_TYPE',

  // orders & payments
  'INVALID_STATUS_TRANSITION',
  'INVALID_SIGNATURE',
  'PAYMENT_GATEWAY_ERROR',
  'ORDER_NOT_PAYABLE',
  /** Asked for an invoice on an order that has not been paid for. */
  'INVOICE_NOT_AVAILABLE',
] as const

export type ApiErrorCode = (typeof API_ERROR_CODES)[number]

/** Helper for building a typed error body. */
export function apiError(code: ApiErrorCode, message: string, details?: unknown): ApiError {
  return { error: { code, message, ...(details === undefined ? {} : { details }) } }
}
