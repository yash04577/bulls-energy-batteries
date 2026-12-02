import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../app'
import { PendingSignupModel, MAX_OTP_ATTEMPTS, MAX_OTP_RESENDS } from '../models/pending-signup'
import { ResetTokenModel } from '../models/reset-token'
import { UserModel } from '../models/user'
import { createTestAdmin, createTestUser, bearer, TEST_PASSWORD } from '../test/helpers'
import { verifyPassword } from '../utils/password'

/**
 * Email is mocked so the tests can read the two things the API deliberately
 * never returns: the raw reset token and the signup code.
 */
const sentEmails = vi.hoisted(() => [] as { to: string; name: string; token: string }[])
const sentCodes = vi.hoisted(() => [] as { to: string; name: string; code: string }[])
/** Set by a test to make the next send throw, standing in for Resend refusing. */
const emailFailure = vi.hoisted(() => ({ next: null as Error | null }))

vi.mock('../services/email', () => ({
  sendPasswordResetEmail: vi.fn(async (options: { to: string; name: string; token: string }) => {
    sentEmails.push(options)
  }),
  sendSignupOtpEmail: vi.fn(async (options: { to: string; name: string; code: string }) => {
    if (emailFailure.next) {
      const err = emailFailure.next
      emailFailure.next = null
      throw err
    }
    sentCodes.push(options)
  }),
  logUndeliverableSignupCode: vi.fn(),
  isEmailConfigured: () => true,
  sendEmail: vi.fn(),
  buildResetUrl: (token: string) => `http://localhost:3000/reset-password?token=${token}`,
}))

const app = createApp()

beforeEach(() => {
  sentEmails.length = 0
  sentCodes.length = 0
  emailFailure.next = null
})

/** The code emailed most recently — what the customer would be typing in. */
function latestCode(): string {
  const last = sentCodes.at(-1)
  if (!last) throw new Error('No signup code was emailed')
  return last.code
}

interface SignupBody {
  name?: string
  email: string
  password?: string
  phone?: string
  [key: string]: unknown
}

function postSignup(body: SignupBody) {
  return request(app)
    .post('/auth/signup')
    .send({ name: 'Asha Rao', password: 'a-good-password', ...body })
}

/**
 * Both halves of signup, for the tests that care about the account rather
 * than the verification dance. Returns the `/auth/verify-email` response.
 */
async function completeSignup(body: SignupBody) {
  const challenge = await postSignup(body)
  expect(challenge.status).toBe(202)

  return request(app)
    .post('/auth/verify-email')
    .send({ email: challenge.body.data.email, code: latestCode() })
}

/**
 * Moves a pending signup's clock backwards, so a test can reach the resend
 * cooldown or the expiry without actually waiting for them.
 */
async function ageSignup(email: string, by: { ms: number }) {
  const pending = await PendingSignupModel.findOne({ email })
  if (!pending) throw new Error(`No pending signup for ${email}`)

  await PendingSignupModel.updateOne(
    { _id: pending._id },
    {
      $set: {
        lastSentAt: new Date(pending.lastSentAt.getTime() - by.ms),
        expiresAt: new Date(pending.expiresAt.getTime() - by.ms),
      },
    },
  )
}

describe('POST /auth/signup', () => {
  it('creates no account — only a pending signup and an emailed code', async () => {
    // The whole point of the two-step flow: an address that is never
    // confirmed must not leave a user behind.
    const response = await postSignup({ email: 'asha@example.com' })

    expect(response.status).toBe(202)
    expect(response.body.data).toMatchObject({ email: 'asha@example.com' })
    expect(response.body.data.token).toBeUndefined()
    expect(await UserModel.exists({ email: 'asha@example.com' })).toBeNull()

    expect(sentCodes).toHaveLength(1)
    expect(sentCodes[0]!.to).toBe('asha@example.com')
    expect(sentCodes[0]!.code).toMatch(/^\d{6}$/)
  })

  it('never stores the code or the password in the clear', async () => {
    await postSignup({ email: 'asha@example.com', password: 'a-good-password' })

    const pending = await PendingSignupModel.findOne({ email: 'asha@example.com' }).select(
      '+codeHash +passwordHash',
    )

    expect(pending!.codeHash).not.toBe(latestCode())
    expect(await verifyPassword(latestCode(), pending!.codeHash)).toBe(true)
    expect(pending!.passwordHash).not.toBe('a-good-password')
    expect(await verifyPassword('a-good-password', pending!.passwordHash)).toBe(true)
  })

  it('treats a blank phone as "not given", because the field is optional', async () => {
    // A blank text input posts '', not undefined. The signup form labels
    // phone optional, so '' has to mean absent rather than "invalid number".
    const response = await completeSignup({ email: 'blank-phone@example.com', phone: '' })

    expect(response.status).toBe(201)
    expect(response.body.data.user.phone).toBeUndefined()
  })

  it('still rejects a phone number that is present but malformed', async () => {
    const response = await postSignup({ email: 'bad-phone@example.com', phone: '123' })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_ERROR')
  })

  it('rejects a duplicate email before sending anything', async () => {
    await createTestUser({ email: 'taken@example.com' })

    const response = await postSignup({ email: 'taken@example.com' })

    expect(response.status).toBe(409)
    expect(response.body.error.code).toBe('EMAIL_TAKEN')
    expect(sentCodes).toHaveLength(0)
  })

  it('rejects a short password with field details', async () => {
    const response = await postSignup({ email: 'asha@example.com', password: 'short' })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_ERROR')
    expect(response.body.error.details).toContainEqual(
      expect.objectContaining({ path: 'password' }),
    )
  })

  it('reports a delivery failure instead of leaving someone waiting for mail', async () => {
    // Unlike forgot-password, where a send failure is swallowed on purpose,
    // there is nothing to protect here and nothing else for the customer to
    // go on.
    emailFailure.next = new Error('Resend refused the message')

    const response = await postSignup({ email: 'asha@example.com' })

    expect(response.status).toBe(502)
    expect(response.body.error.code).toBe('EMAIL_SEND_FAILED')

    // Nothing is left holding a code that was never delivered, so the retry
    // below is a clean start rather than a silent no-op behind the cooldown.
    expect(await PendingSignupModel.exists({ email: 'asha@example.com' })).toBeNull()

    const retry = await postSignup({ email: 'asha@example.com' })
    expect(retry.status).toBe(202)
    expect(sentCodes).toHaveLength(1)
  })

  it('resubmitting inside the cooldown keeps the code already in the inbox', async () => {
    await postSignup({ email: 'asha@example.com' })
    const first = latestCode()

    const again = await postSignup({ email: 'asha@example.com', name: 'Asha R' })

    expect(again.status).toBe(202)
    // Still one email: a loop against /auth/signup cannot be used to mail-bomb
    // an address by walking past the resend cooldown.
    expect(sentCodes).toHaveLength(1)

    const verified = await request(app)
      .post('/auth/verify-email')
      .send({ email: 'asha@example.com', code: first })

    expect(verified.status).toBe(201)
    // The corrected details were still taken.
    expect(verified.body.data.user.name).toBe('Asha R')
  })

  it('resubmitting after the cooldown issues a new code and retires the old one', async () => {
    await postSignup({ email: 'asha@example.com' })
    const first = latestCode()

    await ageSignup('asha@example.com', { ms: 61_000 })

    await postSignup({ email: 'asha@example.com' })
    expect(sentCodes).toHaveLength(2)
    expect(latestCode()).not.toBe(first)

    const stale = await request(app)
      .post('/auth/verify-email')
      .send({ email: 'asha@example.com', code: first })

    expect(stale.status).toBe(400)
    expect(stale.body.error.code).toBe('OTP_INVALID')
  })

  it('normalises the email, so case and padding cannot make a second account', async () => {
    const first = await completeSignup({ email: '  Asha@Example.COM ' })

    expect(first.status).toBe(201)
    expect(first.body.data.user.email).toBe('asha@example.com')

    const second = await postSignup({ email: 'ASHA@example.com', name: 'Someone Else' })

    expect(second.status).toBe(409)
    expect(second.body.error.code).toBe('EMAIL_TAKEN')
  })
})

describe('POST /auth/verify-email', () => {
  it('creates the account and returns a usable token', async () => {
    const response = await completeSignup({ email: 'asha@example.com', phone: '9876543210' })

    expect(response.status).toBe(201)
    expect(response.body.data.user).toMatchObject({
      name: 'Asha Rao',
      email: 'asha@example.com',
      role: 'user',
      phone: '9876543210',
    })
    expect(response.body.data.user.passwordHash).toBeUndefined()

    // The token it hands back works straight away.
    const me = await request(app)
      .get('/auth/me')
      .set('Authorization', bearer(response.body.data.token))

    expect(me.status).toBe(200)
    expect(me.body.data.email).toBe('asha@example.com')
  })

  it('stores the password hashed, never in the clear', async () => {
    await completeSignup({ email: 'asha@example.com', password: 'a-good-password' })

    const stored = await UserModel.findOne({ email: 'asha@example.com' }).select('+passwordHash')

    expect(stored?.passwordHash).not.toBe('a-good-password')
    expect(await verifyPassword('a-good-password', stored!.passwordHash)).toBe(true)
  })

  it('ignores a role sent by the client, so nobody can sign up as an admin', async () => {
    // The role is never read from either request: the pending signup is
    // written by the API, and `verify-email` carries only an email and a code.
    const response = await completeSignup({ email: 'asha@example.com', role: 'admin' })

    expect(response.status).toBe(201)
    expect(response.body.data.user.role).toBe('user')
  })

  it('clears the pending signup once the account exists', async () => {
    await completeSignup({ email: 'asha@example.com' })

    expect(await PendingSignupModel.exists({ email: 'asha@example.com' })).toBeNull()
  })

  it('cannot be replayed: the same code a second time finds nothing pending', async () => {
    const challenge = await postSignup({ email: 'asha@example.com' })
    const code = latestCode()

    const first = await request(app)
      .post('/auth/verify-email')
      .send({ email: challenge.body.data.email, code })
    expect(first.status).toBe(201)

    const second = await request(app)
      .post('/auth/verify-email')
      .send({ email: challenge.body.data.email, code })

    expect(second.status).toBe(400)
    expect(second.body.error.code).toBe('NO_PENDING_SIGNUP')
  })

  it('rejects a wrong code and counts the attempt down', async () => {
    await postSignup({ email: 'asha@example.com' })

    const response = await request(app)
      .post('/auth/verify-email')
      .send({ email: 'asha@example.com', code: '000000' })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('OTP_INVALID')
    expect(response.body.error.details).toEqual({ attemptsRemaining: MAX_OTP_ATTEMPTS - 1 })
    expect(await UserModel.exists({ email: 'asha@example.com' })).toBeNull()
  })

  it('burns the pending signup after too many wrong codes', async () => {
    await postSignup({ email: 'asha@example.com' })
    const real = latestCode()
    const wrong = real === '000000' ? '111111' : '000000'

    for (let i = 1; i < MAX_OTP_ATTEMPTS; i += 1) {
      const attempt = await request(app)
        .post('/auth/verify-email')
        .send({ email: 'asha@example.com', code: wrong })
      expect(attempt.body.error.code).toBe('OTP_INVALID')
    }

    const last = await request(app)
      .post('/auth/verify-email')
      .send({ email: 'asha@example.com', code: wrong })

    expect(last.status).toBe(400)
    expect(last.body.error.code).toBe('OTP_ATTEMPTS_EXCEEDED')

    // And the real code is dead too — the whole signup has to start again.
    const afterwards = await request(app)
      .post('/auth/verify-email')
      .send({ email: 'asha@example.com', code: real })

    expect(afterwards.body.error.code).toBe('NO_PENDING_SIGNUP')
    expect(await UserModel.exists({ email: 'asha@example.com' })).toBeNull()
  })

  it('refuses an expired code', async () => {
    await postSignup({ email: 'asha@example.com' })
    const code = latestCode()

    await ageSignup('asha@example.com', { ms: 11 * 60_000 })

    const response = await request(app)
      .post('/auth/verify-email')
      .send({ email: 'asha@example.com', code })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('OTP_EXPIRED')
    expect(await UserModel.exists({ email: 'asha@example.com' })).toBeNull()
  })

  it('returns NO_PENDING_SIGNUP for an email nobody started', async () => {
    const response = await request(app)
      .post('/auth/verify-email')
      .send({ email: 'nobody@example.com', code: '123456' })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('NO_PENDING_SIGNUP')
  })

  it('rejects a code that is not six digits before touching the database', async () => {
    const response = await request(app)
      .post('/auth/verify-email')
      .send({ email: 'asha@example.com', code: '12ab' })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_ERROR')
  })

  it('gives EMAIL_TAKEN if the account appeared while the code sat in an inbox', async () => {
    await postSignup({ email: 'asha@example.com' })
    const code = latestCode()

    await createTestUser({ email: 'asha@example.com' })

    const response = await request(app)
      .post('/auth/verify-email')
      .send({ email: 'asha@example.com', code })

    expect(response.status).toBe(409)
    expect(response.body.error.code).toBe('EMAIL_TAKEN')
  })
})

describe('POST /auth/resend-otp', () => {
  it('sends a fresh code and invalidates the previous one', async () => {
    await postSignup({ email: 'asha@example.com' })
    const first = latestCode()

    await ageSignup('asha@example.com', { ms: 61_000 })

    const response = await request(app).post('/auth/resend-otp').send({ email: 'asha@example.com' })

    expect(response.status).toBe(200)
    expect(sentCodes).toHaveLength(2)
    expect(latestCode()).not.toBe(first)

    const stale = await request(app)
      .post('/auth/verify-email')
      .send({ email: 'asha@example.com', code: first })
    expect(stale.body.error.code).toBe('OTP_INVALID')

    const fresh = await request(app)
      .post('/auth/verify-email')
      .send({ email: 'asha@example.com', code: latestCode() })
    expect(fresh.status).toBe(201)
  })

  it('refuses inside the cooldown and says how long is left', async () => {
    await postSignup({ email: 'asha@example.com' })

    const response = await request(app).post('/auth/resend-otp').send({ email: 'asha@example.com' })

    expect(response.status).toBe(429)
    expect(response.body.error.code).toBe('OTP_RESEND_TOO_SOON')
    expect(response.body.error.details.retryAfterSeconds).toBeGreaterThan(0)
    expect(sentCodes).toHaveLength(1)
  })

  it('gives the new code a clean slate of attempts', async () => {
    await postSignup({ email: 'asha@example.com' })

    for (let i = 0; i < MAX_OTP_ATTEMPTS - 1; i += 1) {
      await request(app).post('/auth/verify-email').send({ email: 'asha@example.com', code: '000000' })
    }

    await ageSignup('asha@example.com', { ms: 61_000 })
    await request(app).post('/auth/resend-otp').send({ email: 'asha@example.com' })

    // Without the reset, one fat-fingered attempt on the new code would end
    // the signup outright.
    const wrong = await request(app)
      .post('/auth/verify-email')
      .send({ email: 'asha@example.com', code: '000000' })

    expect(wrong.body.error.code).toBe('OTP_INVALID')
    expect(wrong.body.error.details).toEqual({ attemptsRemaining: MAX_OTP_ATTEMPTS - 1 })
  })

  it('stops after a fixed number of resends, so one address cannot pump out mail', async () => {
    await postSignup({ email: 'asha@example.com' })

    for (let i = 0; i < MAX_OTP_RESENDS; i += 1) {
      await ageSignup('asha@example.com', { ms: 61_000 })
      const ok = await request(app).post('/auth/resend-otp').send({ email: 'asha@example.com' })
      expect(ok.status).toBe(200)
    }

    await ageSignup('asha@example.com', { ms: 61_000 })
    const response = await request(app).post('/auth/resend-otp').send({ email: 'asha@example.com' })

    expect(response.status).toBe(429)
    expect(response.body.error.code).toBe('RATE_LIMITED')
    expect(sentCodes).toHaveLength(1 + MAX_OTP_RESENDS)
  })

  it('tells an expired signup to start again rather than resending', async () => {
    await postSignup({ email: 'asha@example.com' })
    await ageSignup('asha@example.com', { ms: 11 * 60_000 })

    const response = await request(app).post('/auth/resend-otp').send({ email: 'asha@example.com' })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('NO_PENDING_SIGNUP')
  })

  it('returns NO_PENDING_SIGNUP for an email nobody started', async () => {
    const response = await request(app).post('/auth/resend-otp').send({ email: 'nobody@example.com' })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('NO_PENDING_SIGNUP')
  })
})

describe('POST /auth/login', () => {
  it('signs in with the right password', async () => {
    const { email } = await createTestUser()

    const response = await request(app).post('/auth/login').send({ email, password: TEST_PASSWORD })

    expect(response.status).toBe(200)
    expect(response.body.data.user.email).toBe(email)
    expect(typeof response.body.data.token).toBe('string')
  })

  it('carries the role, which is how the frontend knows where to send an admin', async () => {
    const { email } = await createTestAdmin()

    const response = await request(app).post('/auth/login').send({ email, password: TEST_PASSWORD })

    expect(response.status).toBe(200)
    expect(response.body.data.user.role).toBe('admin')
  })

  it('rejects a wrong password', async () => {
    const { email } = await createTestUser()

    const response = await request(app)
      .post('/auth/login')
      .send({ email, password: 'not-the-password' })

    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('INVALID_CREDENTIALS')
  })

  it('answers identically for an unknown email, so accounts cannot be enumerated', async () => {
    const { email } = await createTestUser()

    const wrongPassword = await request(app)
      .post('/auth/login')
      .send({ email, password: 'not-the-password' })
    const noSuchUser = await request(app)
      .post('/auth/login')
      .send({ email: 'nobody@example.com', password: 'not-the-password' })

    expect(noSuchUser.status).toBe(wrongPassword.status)
    expect(noSuchUser.body).toEqual(wrongPassword.body)
  })
})

describe('GET /auth/me', () => {
  it('returns the signed-in user', async () => {
    const { token, email } = await createTestUser()

    const response = await request(app).get('/auth/me').set('Authorization', bearer(token))

    expect(response.status).toBe(200)
    expect(response.body.data.email).toBe(email)
  })

  it('rejects a request with no token', async () => {
    const response = await request(app).get('/auth/me')

    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('UNAUTHORIZED')
  })

  it('rejects a malformed token and a bare token without the Bearer scheme', async () => {
    const { token } = await createTestUser()

    const garbage = await request(app).get('/auth/me').set('Authorization', 'Bearer not-a-jwt')
    const noScheme = await request(app).get('/auth/me').set('Authorization', token)

    expect(garbage.status).toBe(401)
    expect(noScheme.status).toBe(401)
  })

  it('rejects a token whose user has been deleted', async () => {
    const { token, id } = await createTestUser()
    await UserModel.deleteOne({ _id: id })

    const response = await request(app).get('/auth/me').set('Authorization', bearer(token))

    expect(response.status).toBe(401)
  })
})

describe('password reset', () => {
  it('emails a working link and lets the user sign in with the new password', async () => {
    const { email } = await createTestUser()

    const requested = await request(app).post('/auth/forgot-password').send({ email })
    expect(requested.status).toBe(200)
    expect(sentEmails).toHaveLength(1)

    const { token } = sentEmails[0]

    const reset = await request(app)
      .post('/auth/reset-password')
      .send({ token, password: 'brand-new-password' })
    expect(reset.status).toBe(200)

    const signedIn = await request(app)
      .post('/auth/login')
      .send({ email, password: 'brand-new-password' })
    expect(signedIn.status).toBe(200)

    const oldPassword = await request(app)
      .post('/auth/login')
      .send({ email, password: TEST_PASSWORD })
    expect(oldPassword.status).toBe(401)
  })

  it('stores the token hashed, so the database holds nothing usable', async () => {
    const { email } = await createTestUser()
    await request(app).post('/auth/forgot-password').send({ email })

    const stored = await ResetTokenModel.findOne().lean()

    expect(stored?.tokenHash).toBeDefined()
    expect(stored?.tokenHash).not.toBe(sentEmails[0].token)
  })

  it('says the same thing for an unregistered email, and sends nothing', async () => {
    const { email } = await createTestUser()

    const known = await request(app).post('/auth/forgot-password').send({ email })
    sentEmails.length = 0
    const unknown = await request(app)
      .post('/auth/forgot-password')
      .send({ email: 'nobody@example.com' })

    expect(unknown.status).toBe(known.status)
    expect(unknown.body).toEqual(known.body)
    expect(sentEmails).toHaveLength(0)
  })

  it('refuses a token that has already been used', async () => {
    const { email } = await createTestUser()
    await request(app).post('/auth/forgot-password').send({ email })
    const { token } = sentEmails[0]

    const first = await request(app)
      .post('/auth/reset-password')
      .send({ token, password: 'brand-new-password' })
    expect(first.status).toBe(200)

    const second = await request(app)
      .post('/auth/reset-password')
      .send({ token, password: 'another-password-again' })

    expect(second.status).toBe(400)
    expect(second.body.error.code).toBe('INVALID_TOKEN')

    // The second attempt did not take effect.
    const signedIn = await request(app)
      .post('/auth/login')
      .send({ email, password: 'brand-new-password' })
    expect(signedIn.status).toBe(200)
  })

  it('refuses an expired token with TOKEN_EXPIRED', async () => {
    const { email } = await createTestUser()
    await request(app).post('/auth/forgot-password').send({ email })
    const { token } = sentEmails[0]

    await ResetTokenModel.updateOne({}, { $set: { expiresAt: new Date(Date.now() - 1000) } })

    const response = await request(app)
      .post('/auth/reset-password')
      .send({ token, password: 'brand-new-password' })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('TOKEN_EXPIRED')
  })

  it('refuses a token that was never issued', async () => {
    const response = await request(app)
      .post('/auth/reset-password')
      .send({ token: 'a'.repeat(64), password: 'brand-new-password' })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('INVALID_TOKEN')
  })

  it('retires an earlier link when a second one is requested', async () => {
    const { email } = await createTestUser()

    await request(app).post('/auth/forgot-password').send({ email })
    const firstToken = sentEmails[0].token

    await request(app).post('/auth/forgot-password').send({ email })
    const secondToken = sentEmails[1].token

    const usingFirst = await request(app)
      .post('/auth/reset-password')
      .send({ token: firstToken, password: 'brand-new-password' })
    expect(usingFirst.status).toBe(400)

    const usingSecond = await request(app)
      .post('/auth/reset-password')
      .send({ token: secondToken, password: 'brand-new-password' })
    expect(usingSecond.status).toBe(200)
  })
})

describe('POST /auth/change-password', () => {
  it('changes the password when the current one is right', async () => {
    const { token, email } = await createTestUser()

    const response = await request(app)
      .post('/auth/change-password')
      .set('Authorization', bearer(token))
      .send({ currentPassword: TEST_PASSWORD, newPassword: 'a-brand-new-password' })

    expect(response.status).toBe(200)

    const signedIn = await request(app)
      .post('/auth/login')
      .send({ email, password: 'a-brand-new-password' })
    expect(signedIn.status).toBe(200)
  })

  it('rejects a wrong current password and leaves the old one working', async () => {
    const { token, email } = await createTestUser()

    const response = await request(app)
      .post('/auth/change-password')
      .set('Authorization', bearer(token))
      .send({ currentPassword: 'wrongpassword', newPassword: 'a-brand-new-password' })

    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('INVALID_CREDENTIALS')

    const signedIn = await request(app).post('/auth/login').send({ email, password: TEST_PASSWORD })
    expect(signedIn.status).toBe(200)
  })

  it('needs a token', async () => {
    const response = await request(app)
      .post('/auth/change-password')
      .send({ currentPassword: TEST_PASSWORD, newPassword: 'a-brand-new-password' })

    expect(response.status).toBe(401)
  })
})

describe('rate limiting', () => {
  it('does not meter GET /auth/me, which runs on every page load', async () => {
    const { token } = await createTestUser()

    // Comfortably past the 30-per-15-minutes budget the credential routes get.
    for (let i = 0; i < 40; i += 1) {
      const response = await request(app).get('/auth/me').set('Authorization', bearer(token))
      expect(response.status).toBe(200)
    }
  })
})
