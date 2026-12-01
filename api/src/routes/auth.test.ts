import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../app'
import { ResetTokenModel } from '../models/reset-token'
import { UserModel } from '../models/user'
import { createTestAdmin, createTestUser, bearer, TEST_PASSWORD } from '../test/helpers'
import { verifyPassword } from '../utils/password'

/**
 * Email is mocked so the test can read the raw reset token, which is the one
 * thing the API deliberately never returns.
 */
const sentEmails = vi.hoisted(() => [] as { to: string; name: string; token: string }[])

vi.mock('../services/email', () => ({
  sendPasswordResetEmail: vi.fn(async (options: { to: string; name: string; token: string }) => {
    sentEmails.push(options)
  }),
  sendEmail: vi.fn(),
  buildResetUrl: (token: string) => `http://localhost:3000/reset-password?token=${token}`,
}))

const app = createApp()

beforeEach(() => {
  sentEmails.length = 0
})

describe('POST /auth/signup', () => {
  it('treats a blank phone as "not given", because the field is optional', async () => {
    // A blank text input posts '', not undefined. The signup form labels
    // phone optional, so '' has to mean absent rather than "invalid number".
    const response = await request(app).post('/auth/signup').send({
      name: 'Asha Rao',
      email: 'blank-phone@example.com',
      password: 'a-good-password',
      phone: '',
    })

    expect(response.status).toBe(201)
    expect(response.body.data.user.phone).toBeUndefined()
  })

  it('still rejects a phone number that is present but malformed', async () => {
    const response = await request(app).post('/auth/signup').send({
      name: 'Asha Rao',
      email: 'bad-phone@example.com',
      password: 'a-good-password',
      phone: '123',
    })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_ERROR')
  })

  it('creates an account and returns a usable token', async () => {
    const response = await request(app).post('/auth/signup').send({
      name: 'Asha Rao',
      email: 'asha@example.com',
      password: 'a-good-password',
      phone: '9876543210',
    })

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
    await request(app)
      .post('/auth/signup')
      .send({ name: 'Asha Rao', email: 'asha@example.com', password: 'a-good-password' })

    const stored = await UserModel.findOne({ email: 'asha@example.com' }).select('+passwordHash')

    expect(stored?.passwordHash).not.toBe('a-good-password')
    expect(await verifyPassword('a-good-password', stored!.passwordHash)).toBe(true)
  })

  it('normalises the email, so case and padding cannot make a second account', async () => {
    const first = await request(app)
      .post('/auth/signup')
      .send({ name: 'Asha Rao', email: '  Asha@Example.COM ', password: 'a-good-password' })

    expect(first.status).toBe(201)
    expect(first.body.data.user.email).toBe('asha@example.com')

    const second = await request(app)
      .post('/auth/signup')
      .send({ name: 'Someone Else', email: 'ASHA@example.com', password: 'another-password' })

    expect(second.status).toBe(409)
    expect(second.body.error.code).toBe('EMAIL_TAKEN')
  })

  it('rejects a duplicate email with EMAIL_TAKEN', async () => {
    await createTestUser({ email: 'taken@example.com' })

    const response = await request(app)
      .post('/auth/signup')
      .send({ name: 'Asha Rao', email: 'taken@example.com', password: 'a-good-password' })

    expect(response.status).toBe(409)
    expect(response.body.error.code).toBe('EMAIL_TAKEN')
  })

  it('rejects a short password with field details', async () => {
    const response = await request(app)
      .post('/auth/signup')
      .send({ name: 'Asha Rao', email: 'asha@example.com', password: 'short' })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_ERROR')
    expect(response.body.error.details).toContainEqual(
      expect.objectContaining({ path: 'password' }),
    )
  })

  it('ignores a role sent by the client, so nobody can sign up as an admin', async () => {
    const response = await request(app).post('/auth/signup').send({
      name: 'Asha Rao',
      email: 'asha@example.com',
      password: 'a-good-password',
      role: 'admin',
    })

    expect(response.status).toBe(201)
    expect(response.body.data.user.role).toBe('user')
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
