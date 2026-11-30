import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createApp } from '../app'
import { createTestUser, bearer, missingId } from '../test/helpers'

const app = createApp()

const ADDRESS = {
  label: 'Home',
  fullName: 'Asha Rao',
  phone: '9876543210',
  line1: '12 MG Road',
  city: 'Bengaluru',
  state: 'Karnataka',
  pincode: '560001',
  country: 'India',
}

async function withAddress(token: string, overrides: Record<string, unknown> = {}) {
  const response = await request(app)
    .post('/profile/addresses')
    .set('Authorization', bearer(token))
    .send({ ...ADDRESS, ...overrides })

  expect(response.status).toBe(200)
  return response.body.data
}

describe('PATCH /profile', () => {
  it('updates the name and phone and returns the whole user', async () => {
    const { token, email } = await createTestUser()

    const response = await request(app)
      .patch('/profile')
      .set('Authorization', bearer(token))
      .send({ name: 'Asha Rao', phone: '9876543210' })

    expect(response.status).toBe(200)
    expect(response.body.data).toMatchObject({ name: 'Asha Rao', phone: '9876543210', email })
    expect(response.body.data.addresses).toEqual([])
  })

  it('cannot be used to change the email or grant itself a role', async () => {
    const { token, email } = await createTestUser()

    const response = await request(app)
      .patch('/profile')
      .set('Authorization', bearer(token))
      .send({ name: 'Asha Rao', email: 'new@example.com', role: 'admin' })

    expect(response.status).toBe(200)
    expect(response.body.data.email).toBe(email)
    expect(response.body.data.role).toBe('user')
  })

  it('needs a token', async () => {
    const response = await request(app).patch('/profile').send({ name: 'Asha Rao' })

    expect(response.status).toBe(401)
  })
})

describe('addresses', () => {
  it('makes the first address the default, whatever was asked for', async () => {
    const { token } = await createTestUser()

    const user = await withAddress(token, { isDefault: false })

    expect(user.addresses).toHaveLength(1)
    expect(user.addresses[0]).toMatchObject({ label: 'Home', city: 'Bengaluru', isDefault: true })
    expect(typeof user.addresses[0].id).toBe('string')
  })

  it('leaves a second address alone unless it asks to be the default', async () => {
    const { token } = await createTestUser()
    await withAddress(token)
    const user = await withAddress(token, { label: 'Office' })

    expect(user.addresses).toHaveLength(2)
    expect(user.addresses[0].isDefault).toBe(true)
    expect(user.addresses[1].isDefault).toBe(false)
  })

  it('moves the default when a new address claims it', async () => {
    const { token } = await createTestUser()
    await withAddress(token)
    const user = await withAddress(token, { label: 'Office', isDefault: true })

    expect(user.addresses.filter((a: { isDefault: boolean }) => a.isDefault)).toHaveLength(1)
    expect(user.addresses[1].isDefault).toBe(true)
  })

  it('updates one address without disturbing the others', async () => {
    const { token } = await createTestUser()
    await withAddress(token)
    const before = await withAddress(token, { label: 'Office' })
    const target = before.addresses[1].id

    const response = await request(app)
      .patch(`/profile/addresses/${target}`)
      .set('Authorization', bearer(token))
      .send({ city: 'Mysuru', pincode: '570001' })

    expect(response.status).toBe(200)
    expect(response.body.data.addresses[1]).toMatchObject({
      label: 'Office',
      city: 'Mysuru',
      pincode: '570001',
      // Untouched fields survive a partial update.
      line1: '12 MG Road',
    })
    expect(response.body.data.addresses[0].city).toBe('Bengaluru')
  })

  it('clears the flag on the others when one is promoted to default', async () => {
    const { token } = await createTestUser()
    await withAddress(token)
    const before = await withAddress(token, { label: 'Office' })

    const response = await request(app)
      .patch(`/profile/addresses/${before.addresses[1].id}`)
      .set('Authorization', bearer(token))
      .send({ isDefault: true })

    expect(response.status).toBe(200)
    expect(response.body.data.addresses[0].isDefault).toBe(false)
    expect(response.body.data.addresses[1].isDefault).toBe(true)
  })

  it('deletes an address', async () => {
    const { token } = await createTestUser()
    const before = await withAddress(token)

    const response = await request(app)
      .delete(`/profile/addresses/${before.addresses[0].id}`)
      .set('Authorization', bearer(token))

    expect(response.status).toBe(200)
    expect(response.body.data.addresses).toEqual([])
  })

  it('promotes another address when the default is deleted', async () => {
    const { token } = await createTestUser()
    await withAddress(token)
    const before = await withAddress(token, { label: 'Office' })

    const response = await request(app)
      .delete(`/profile/addresses/${before.addresses[0].id}`)
      .set('Authorization', bearer(token))

    expect(response.status).toBe(200)
    expect(response.body.data.addresses).toHaveLength(1)
    expect(response.body.data.addresses[0]).toMatchObject({ label: 'Office', isDefault: true })
  })

  it('returns 404 for an address that does not exist', async () => {
    const { token } = await createTestUser()

    const patched = await request(app)
      .patch(`/profile/addresses/${missingId()}`)
      .set('Authorization', bearer(token))
      .send({ city: 'Mysuru' })
    const deleted = await request(app)
      .delete(`/profile/addresses/${missingId()}`)
      .set('Authorization', bearer(token))

    expect(patched.status).toBe(404)
    expect(patched.body.error.code).toBe('NOT_FOUND')
    expect(deleted.status).toBe(404)
  })

  it('returns 404 for an address belonging to someone else, so ids cannot be probed', async () => {
    const mine = await createTestUser()
    const theirs = await createTestUser()
    const theirAddress = await withAddress(theirs.token)

    const response = await request(app)
      .delete(`/profile/addresses/${theirAddress.addresses[0].id}`)
      .set('Authorization', bearer(mine.token))

    expect(response.status).toBe(404)
  })

  it('rejects an invalid address body with field details', async () => {
    const { token } = await createTestUser()

    const response = await request(app)
      .post('/profile/addresses')
      .set('Authorization', bearer(token))
      .send({ ...ADDRESS, pincode: '12', phone: '123' })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_ERROR')
    expect(response.body.error.details.map((d: { path: string }) => d.path)).toEqual(
      expect.arrayContaining(['pincode', 'phone']),
    )
  })

  it('needs a token', async () => {
    const response = await request(app).post('/profile/addresses').send(ADDRESS)

    expect(response.status).toBe(401)
  })
})
