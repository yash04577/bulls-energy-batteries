import type {
  AuthResponse,
  ChangePasswordRequest,
  CreateAddressRequest,
  ForgotPasswordRequest,
  LoginRequest,
  MessageResponse,
  ResendOtpRequest,
  ResetPasswordRequest,
  SignupChallenge,
  SignupRequest,
  UpdateAddressRequest,
  UpdateProfileRequest,
  User,
  VerifyEmailRequest,
} from '@store/shared'
import { apiClient } from '@/lib/api-client'

/**
 * Auth and profile — routes 1–10 in shared/API.md.
 *
 * The six unauthenticated routes are sent with `anonymous: true`: they need
 * no token, and more importantly a 401 from them means "those credentials are
 * wrong", not "your session expired". Without this, a failed sign-in would
 * trip the client's global sign-out handler.
 */
export const authService = {
  /** POST /auth/login */
  async login(body: LoginRequest): Promise<AuthResponse> {
    return apiClient.post<AuthResponse>('/auth/login', { body, anonymous: true })
  },

  /**
   * POST /auth/signup — step one. Creates no account: it emails a code and
   * returns the challenge. `verifyEmail` is what produces a session.
   */
  async signup(body: SignupRequest): Promise<SignupChallenge> {
    return apiClient.post<SignupChallenge>('/auth/signup', { body, anonymous: true })
  },

  /** POST /auth/verify-email — step two, which creates the account. */
  async verifyEmail(body: VerifyEmailRequest): Promise<AuthResponse> {
    return apiClient.post<AuthResponse>('/auth/verify-email', { body, anonymous: true })
  },

  /** POST /auth/resend-otp */
  async resendOtp(body: ResendOtpRequest): Promise<SignupChallenge> {
    return apiClient.post<SignupChallenge>('/auth/resend-otp', { body, anonymous: true })
  },

  /** GET /auth/me — verifies the stored token and restores the session. */
  async me(): Promise<User> {
    return apiClient.get<User>('/auth/me')
  },

  /** POST /auth/forgot-password — same reply whether or not the email exists. */
  async forgotPassword(body: ForgotPasswordRequest): Promise<MessageResponse> {
    return apiClient.post<MessageResponse>('/auth/forgot-password', { body, anonymous: true })
  },

  /** POST /auth/reset-password */
  async resetPassword(body: ResetPasswordRequest): Promise<MessageResponse> {
    return apiClient.post<MessageResponse>('/auth/reset-password', { body, anonymous: true })
  },

  /** POST /auth/change-password */
  async changePassword(body: ChangePasswordRequest): Promise<MessageResponse> {
    return apiClient.post<MessageResponse>('/auth/change-password', { body })
  },

  /* ------------------------------------------------------------- profile */
  // All four of these return the whole updated User, so the client replaces
  // its cached user wholesale instead of patching it locally.

  /** PATCH /profile */
  async updateProfile(body: UpdateProfileRequest): Promise<User> {
    return apiClient.patch<User>('/profile', { body })
  },

  /** POST /profile/addresses */
  async createAddress(body: CreateAddressRequest): Promise<User> {
    return apiClient.post<User>('/profile/addresses', { body })
  },

  /** PATCH /profile/addresses/:addressId */
  async updateAddress(addressId: string, body: UpdateAddressRequest): Promise<User> {
    return apiClient.patch<User>(`/profile/addresses/${encodeURIComponent(addressId)}`, { body })
  },

  /** DELETE /profile/addresses/:addressId */
  async deleteAddress(addressId: string): Promise<User> {
    return apiClient.delete<User>(`/profile/addresses/${encodeURIComponent(addressId)}`)
  },
}
