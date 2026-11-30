import { emailSchema, passwordSchema } from '@store/shared'
import { connectDb, disconnectDb } from '../config/db'
import { env } from '../config/env'
import { logger } from '../config/logger'
import { UserModel } from '../models/user'
import { hashPassword } from '../utils/password'

/**
 * `pnpm --filter @store/api seed:admin`
 *
 * Creates the admin account, or resets its password and role if it already
 * exists. There is no admin signup route — this script is the only way an
 * admin comes into being (CLAUDE.md section 1).
 *
 * Re-running it is how you rotate the admin password: change
 * ADMIN_SEED_PASSWORD in api/.env and run it again.
 */
async function main(): Promise<void> {
  const email = emailSchema.safeParse(env.ADMIN_SEED_EMAIL)
  const password = passwordSchema.safeParse(env.ADMIN_SEED_PASSWORD)

  if (!email.success || !password.success) {
    throw new Error(
      'Set ADMIN_SEED_EMAIL to a valid email and ADMIN_SEED_PASSWORD to a password of ' +
        'at least 8 characters in api/.env, then run this again.',
    )
  }

  await connectDb()

  // See seed-products.ts: don't exit before the unique email index exists.
  await UserModel.init()

  const passwordHash = await hashPassword(password.data)
  const existing = await UserModel.findOne({ email: email.data }).lean()

  await UserModel.updateOne(
    { email: email.data },
    {
      $set: { role: 'admin', passwordHash },
      $setOnInsert: { name: 'Store Admin', addresses: [] },
    },
    { upsert: true },
  )

  // The password itself is never logged (CLAUDE.md section 7).
  logger.info(
    { email: email.data, action: existing ? 'updated' : 'created' },
    'Seeded admin user',
  )
}

main()
  .catch((err: unknown) => {
    logger.error({ err: err instanceof Error ? err.message : err }, 'Admin seed failed')
    process.exitCode = 1
  })
  .finally(() => disconnectDb())
