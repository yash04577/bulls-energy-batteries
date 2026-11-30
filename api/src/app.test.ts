import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createApp } from './app'

/**
 * The app boots and the envelope conventions hold. Routes arrive in later
 * tasks; this is the floor they all stand on.
 */
describe('app', () => {
  const app = createApp()

  it('serves GET /health in the success envelope', async () => {
    const response = await request(app).get('/health')

    expect(response.status).toBe(200)
    expect(response.body.data).toMatchObject({ status: 'ok' })
    expect(typeof response.body.data.timestamp).toBe('string')
  })

  it('returns the error envelope for an unknown route', async () => {
    const response = await request(app).get('/nope')

    expect(response.status).toBe(404)
    expect(response.body.error.code).toBe('NOT_FOUND')
  })

  it('rejects a malformed JSON body as BAD_REQUEST, not a crash', async () => {
    const response = await request(app)
      .post('/health')
      .set('Content-Type', 'application/json')
      .send('{"broken":')

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('BAD_REQUEST')
  })

  it('sets the helmet security headers', async () => {
    const response = await request(app).get('/health')

    expect(response.headers['x-content-type-options']).toBe('nosniff')
    expect(response.headers['x-powered-by']).toBeUndefined()
  })
})
