import { Types } from 'mongoose'
import { connectDb, disconnectDb, ensureIndexes } from '../config/db'
import { logger } from '../config/logger'
import { ProductModel } from '../models/product'
import { buildSeedProducts } from './product-seed-data'

/**
 * `pnpm --filter @store/api seed:products`
 *
 * Loads the sample catalogue. Safe to re-run: products are upserted by their
 * deterministic id, so nothing is duplicated and nothing an admin added is
 * deleted. Edits made in the admin panel to a *seeded* product are overwritten,
 * which is the point of re-running it.
 */
async function main(): Promise<void> {
  await connectDb()

  await ensureIndexes()

  const products = buildSeedProducts()

  const result = await ProductModel.bulkWrite(
    products.map(({ id, createdAt, ...fields }) => ({
      updateOne: {
        filter: { _id: new Types.ObjectId(id) },
        update: { $set: { ...fields, createdAt, updatedAt: new Date() } },
        upsert: true,
      },
    })),
    // Timestamps are set explicitly above. Leaving Mongoose to add its own
    // would collide with `createdAt` on the insert half of the upsert.
    { timestamps: false },
  )

  logger.info(
    {
      inserted: result.upsertedCount,
      updated: result.modifiedCount,
      total: await ProductModel.countDocuments(),
    },
    'Seeded products',
  )
}

main()
  .catch((err: unknown) => {
    logger.error({ err }, 'Product seed failed')
    process.exitCode = 1
  })
  .finally(() => disconnectDb())
