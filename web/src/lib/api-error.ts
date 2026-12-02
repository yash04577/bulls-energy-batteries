import type { ApiErrorCode } from '@store/shared'

/**
 * A typed error matching the API's `{ error: { code, message, details? } }`
 * envelope. Services throw this — both the mock bodies today and the real
 * `apiClient` calls from Phase 3 — so UI error handling never changes.
 */
export class ApiError extends Error {
  readonly code: ApiErrorCode
  readonly status: number
  readonly details: unknown

  constructor(code: ApiErrorCode, message: string, status = 400, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.details = details
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

/** Human-friendly copy per error code, for toasts and inline form errors. */
const MESSAGES: Partial<Record<ApiErrorCode, string>> = {
  VALIDATION_ERROR: 'Please check the highlighted fields and try again.',
  UNAUTHORIZED: 'Please sign in to continue.',
  FORBIDDEN: 'You do not have access to this.',
  NOT_FOUND: 'We could not find what you were looking for.',
  RATE_LIMITED: 'Too many attempts. Please wait a moment and try again.',
  INTERNAL: 'Something went wrong at our end. Please try again.',
  INVALID_CREDENTIALS: 'That email or password is not right.',
  EMAIL_TAKEN: 'An account with this email already exists.',
  INVALID_TOKEN: 'This link is not valid. Please request a new one.',
  TOKEN_EXPIRED: 'This link has expired. Please request a new one.',
  OTP_INVALID: 'That code is not right. Check your email and try again.',
  OTP_EXPIRED: 'That code has expired. Ask for a new one.',
  OTP_ATTEMPTS_EXCEEDED: 'Too many incorrect codes. Please start again.',
  NO_PENDING_SIGNUP: 'Your signup has expired. Please enter your details again.',
  OTP_RESEND_TOO_SOON: 'Please wait a moment before asking for another code.',
  EMAIL_SEND_FAILED: 'We could not send your verification code. Check the address and try again.',
  SLUG_TAKEN: 'Another product is already using this slug.',
  PRODUCT_INACTIVE: 'This product is no longer available.',
  OUT_OF_STOCK: 'This product is out of stock.',
  FILE_TOO_LARGE: 'That image is too large. The limit is 5MB.',
  UNSUPPORTED_FILE_TYPE: 'Please upload an image file.',
  INVALID_STATUS_TRANSITION: 'That status change is not allowed.',
  INVALID_SIGNATURE: 'We could not verify this payment.',
  PAYMENT_GATEWAY_ERROR: 'The payment provider is not responding. Please try again.',
  ORDER_NOT_PAYABLE: 'This order can no longer be paid for.',
}

/** Turns any thrown value into something safe to show a user. */
export function errorMessage(error: unknown): string {
  if (isApiError(error)) return MESSAGES[error.code] ?? error.message
  if (error instanceof Error && error.message) return error.message
  return 'Something went wrong. Please try again.'
}
