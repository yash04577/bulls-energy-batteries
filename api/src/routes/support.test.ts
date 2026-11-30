import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../app'
import { SupportMessageModel } from '../models/support-message'
import { bearer, createTestUser } from '../test/helpers'

const forwarded = vi.hoisted(() => [] as { subject: string; email: string; userId?: string }[])

vi.mock('../services/email', () => ({
  sendSupportMessageEmail: vi.fn(async (options: { subject: string; email: string; userId?: string }) => {
    forwarded.push(options)
  }),
  sendPasswordResetEmail: vi.fn(),
  sendEmail: vi.fn(),
  buildResetUrl: (token: string) => `http://localhost:3000/reset-password?token=${token}`,
}))

const app = createApp()

const MESSAGE = {
  name: 'Asha Rao',
  email: 'asha@example.com',
  subject: 'Where is my order?',
  message: 'I ordered a charger last week and would like an update, please.',
}

beforeEach(() => {
  forwarded.length = 0
})

describe('POST /support', () => {
  it('saves the message and forwards it by email', async () => {
    const response = await request(app).post('/support').send(MESSAGE)

    expect(response.status).toBe(201)
    expect(response.body.data.message).toContain('Thanks')

    const saved = await SupportMessageModel.findOne().lean()
    expect(saved).toMatchObject({ email: 'asha@example.com', subject: 'Where is my order?' })
    expect(saved?.user).toBeUndefined()

    expect(forwarded).toHaveLength(1)
    expect(forwarded[0].subject).toBe('Where is my order?')
  })

  it('links the message to the sender when they are signed in', async () => {
    const { token, id } = await createTestUser()

    const response = await request(app)
      .post('/support')
      .set('Authorization', bearer(token))
      .send(MESSAGE)

    expect(response.status).toBe(201)

    const saved = await SupportMessageModel.findOne().lean()
    expect(saved?.user?.toString()).toBe(id)
    expect(forwarded[0].userId).toBe(id)
  })

  it('still works when the token is stale, because the form is public', async () => {
    const response = await request(app)
      .post('/support')
      .set('Authorization', 'Bearer not-a-real-token')
      .send(MESSAGE)

    expect(response.status).toBe(201)

    const saved = await SupportMessageModel.findOne().lean()
    expect(saved?.user).toBeUndefined()
  })

  it('rejects a message that is too short, with field details', async () => {
    const response = await request(app)
      .post('/support')
      .send({ ...MESSAGE, message: 'help' })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_ERROR')
    expect(response.body.error.details).toContainEqual(
      expect.objectContaining({ path: 'message' }),
    )
    expect(await SupportMessageModel.countDocuments()).toBe(0)
  })

  it('still accepts the message when forwarding it fails', async () => {
    const email = await import('../services/email')
    vi.mocked(email.sendSupportMessageEmail).mockRejectedValueOnce(new Error('Resend is down'))

    const response = await request(app).post('/support').send(MESSAGE)

    expect(response.status).toBe(201)
    expect(await SupportMessageModel.countDocuments()).toBe(1)
  })
})
