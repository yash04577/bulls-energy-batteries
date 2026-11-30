import express from 'express'
import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { errorHandler } from './error-handler'
import { currentUser, requireAdmin, requireAuth } from './require-auth'
import { createTestAdmin, createTestUser, bearer } from '../test/helpers'
import { signToken } from '../utils/jwt'

/**
 * The role guard, tested on its own. The admin routes it protects arrive in
 * task 2.3; this is the middleware they will all sit behind.
 */
function adminApp() {
  const app = express()
  app.get('/admin/thing', requireAuth, requireAdmin, (req, res) => {
    res.json({ data: { role: currentUser(req).role } })
  })
  app.use(errorHandler)
  return app
}

describe('requireAdmin', () => {
  const app = adminApp()

  it('lets an admin through', async () => {
    const { token } = await createTestAdmin()

    const response = await request(app).get('/admin/thing').set('Authorization', bearer(token))

    expect(response.status).toBe(200)
    expect(response.body.data.role).toBe('admin')
  })

  it('refuses a signed-in non-admin with 403', async () => {
    const { token } = await createTestUser()

    const response = await request(app).get('/admin/thing').set('Authorization', bearer(token))

    expect(response.status).toBe(403)
    expect(response.body.error.code).toBe('FORBIDDEN')
  })

  it('refuses an anonymous request with 401', async () => {
    const response = await request(app).get('/admin/thing')

    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('UNAUTHORIZED')
  })

  it('reads the role from the database, not from the token', async () => {
    // A token that claims to be an admin for a user who is not one.
    const { id } = await createTestUser()
    const forged = signToken({ id, role: 'admin' })

    const response = await request(app).get('/admin/thing').set('Authorization', bearer(forged))

    expect(response.status).toBe(403)
  })
})
