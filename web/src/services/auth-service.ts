import type {
  AuthResponse,
  ChangePasswordRequest,
  CreateAddressRequest,
  ForgotPasswordRequest,
  LoginRequest,
  MessageResponse,
  ResetPasswordRequest,
  SignupRequest,
  UpdateAddressRequest,
  UpdateProfileRequest,
  User,
} from '@store/shared'
import { ApiError } from '@/lib/api-error'
import { MOCK_ADMIN_EMAIL, MOCK_CUSTOMER_EMAIL } from '@/mocks'
import { db, findUserByEmail, findUserById, replaceUser } from './mock-db'
import { mockDelay, newMockId, nowIso } from './mock-utils'

/**
 * Auth and profile. Signatures are final — Phase 3 swaps the bodies for
 * `apiClient` calls against routes 1–10 in shared/API.md.
 *
 * Mock rules: `user@test.com` and `admin@test.com` sign in with **any**
 * password. Every other email is rejected as invalid credentials.
 */

/** Who the current mock token belongs to. Reset on reload; Phase 3 uses the real JWT. */
let currentUserId: string | null = null

export function setMockCurrentUser(userId: string | null): void {
  currentUserId = userId
}

function mockToken(user: User): string {
  return `mock.${user.id}.${user.role}`
}

/** Parses the id back out of a mock token, so a reload can restore the session. */
export function userIdFromMockToken(token: string): string | null {
  const parts = token.split('.')
  return parts[0] === 'mock' && parts[1] ? parts[1] : null
}

function requireCurrentUser(): User {
  const user = currentUserId ? findUserById(currentUserId) : undefined
  if (!user) throw new ApiError('UNAUTHORIZED', 'Please sign in to continue.', 401)
  return user
}

const MOCK_LOGINS = new Set([MOCK_CUSTOMER_EMAIL, MOCK_ADMIN_EMAIL])

export const authService = {
  /** POST /auth/login */
  async login(body: LoginRequest): Promise<AuthResponse> {
    await mockDelay()
    const email = body.email.trim().toLowerCase()

    // Mock rule: only the two demo accounts sign in, with any password.
    if (!MOCK_LOGINS.has(email)) {
      throw new ApiError('INVALID_CREDENTIALS', 'That email or password is not right.', 401)
    }

    const user = findUserByEmail(email)
    if (!user) {
      throw new ApiError('INVALID_CREDENTIALS', 'That email or password is not right.', 401)
    }

    currentUserId = user.id
    return { token: mockToken(user), user }
  },

  /** POST /auth/signup */
  async signup(body: SignupRequest): Promise<AuthResponse> {
    await mockDelay()
    const email = body.email.trim().toLowerCase()

    if (findUserByEmail(email)) {
      throw new ApiError('EMAIL_TAKEN', 'An account with this email already exists.', 409)
    }

    const user: User = {
      id: newMockId(),
      name: body.name,
      email,
      role: 'user',
      ...(body.phone ? { phone: body.phone } : {}),
      addresses: [],
      createdAt: nowIso(),
    }

    db.users.push(user)
    currentUserId = user.id
    return { token: mockToken(user), user }
  },

  /** GET /auth/me — restores the session from a stored token. */
  async me(): Promise<User> {
    await mockDelay(150, 300)
    return requireCurrentUser()
  },

  /** POST /auth/forgot-password — same reply whether or not the email exists. */
  async forgotPassword(_body: ForgotPasswordRequest): Promise<MessageResponse> {
    await mockDelay()
    return { message: 'If that email is registered, we have sent a reset link.' }
  },

  /** POST /auth/reset-password */
  async resetPassword(body: ResetPasswordRequest): Promise<MessageResponse> {
    await mockDelay()
    // Mock rule: the literal token "expired" fails, so the error path is clickable.
    if (body.token === 'expired') {
      throw new ApiError('TOKEN_EXPIRED', 'This link has expired.', 400)
    }
    if (body.token.length < 8) {
      throw new ApiError('INVALID_TOKEN', 'This link is not valid.', 400)
    }
    return { message: 'Your password has been reset. You can sign in now.' }
  },

  /** POST /auth/change-password */
  async changePassword(body: ChangePasswordRequest): Promise<MessageResponse> {
    await mockDelay()
    requireCurrentUser()
    // Mock rule: "wrongpassword" is rejected, so the error path is clickable.
    if (body.currentPassword === 'wrongpassword') {
      throw new ApiError('INVALID_CREDENTIALS', 'Your current password is not right.', 401)
    }
    return { message: 'Your password has been updated.' }
  },

  /** PATCH /profile */
  async updateProfile(body: UpdateProfileRequest): Promise<User> {
    await mockDelay()
    const user = requireCurrentUser()
    return replaceUser({
      ...user,
      ...(body.name === undefined ? {} : { name: body.name }),
      ...(body.phone === undefined ? {} : { phone: body.phone }),
    })
  },

  /** POST /profile/addresses */
  async createAddress(body: CreateAddressRequest): Promise<User> {
    await mockDelay()
    const user = requireCurrentUser()
    const makeDefault = body.isDefault || user.addresses.length === 0

    const addresses = user.addresses.map((a) =>
      makeDefault ? { ...a, isDefault: false } : { ...a },
    )
    addresses.push({ ...body, id: newMockId(), isDefault: makeDefault })

    return replaceUser({ ...user, addresses })
  },

  /** PATCH /profile/addresses/:addressId */
  async updateAddress(addressId: string, body: UpdateAddressRequest): Promise<User> {
    await mockDelay()
    const user = requireCurrentUser()
    const existing = user.addresses.find((a) => a.id === addressId)
    if (!existing) throw new ApiError('NOT_FOUND', 'Address not found', 404)

    const makeDefault = body.isDefault ?? existing.isDefault

    const addresses = user.addresses.map((a) => {
      if (a.id === addressId) return { ...a, ...body, id: a.id, isDefault: makeDefault }
      return makeDefault ? { ...a, isDefault: false } : a
    })

    return replaceUser({ ...user, addresses })
  },

  /** DELETE /profile/addresses/:addressId */
  async deleteAddress(addressId: string): Promise<User> {
    await mockDelay()
    const user = requireCurrentUser()
    const addresses = user.addresses.filter((a) => a.id !== addressId)
    if (addresses.length === user.addresses.length) {
      throw new ApiError('NOT_FOUND', 'Address not found', 404)
    }
    // Keep exactly one default address if any remain.
    if (addresses.length > 0 && !addresses.some((a) => a.isDefault)) {
      addresses[0] = { ...addresses[0]!, isDefault: true }
    }
    return replaceUser({ ...user, addresses })
  },
}
