import { v2 as cloudinary } from 'cloudinary'
import type { UploadImageResponse } from '@store/shared'
import { env } from '../config/env'
import { logger } from '../config/logger'
import { AppError } from '../utils/app-error'

/**
 * Product image storage. Uploads go through the API rather than straight from
 * the browser, so the Cloudinary secret never leaves the server.
 */

const isConfigured = Boolean(
  env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET,
)

if (isConfigured) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  })
}

/** Everything this app uploads lives under one folder. */
const FOLDER = 'store/products'

function requireConfigured(): void {
  if (!isConfigured) {
    throw new AppError(
      500,
      'INTERNAL',
      'Image uploads are not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET.',
    )
  }
}

export function uploadImage(buffer: Buffer): Promise<UploadImageResponse> {
  requireConfigured()

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: FOLDER, resource_type: 'image' },
      (error, result) => {
        if (error || !result) {
          reject(
            new AppError(502, 'INTERNAL', 'The image could not be uploaded. Please try again.', {
              cause: error?.message,
            }),
          )
          return
        }
        resolve({ url: result.secure_url, publicId: result.public_id })
      },
    )

    stream.end(buffer)
  })
}

/**
 * Deletes an image. Failures are logged rather than thrown: an orphaned file
 * in Cloudinary is untidy, but failing the product save because cleanup failed
 * would be worse — the admin's actual edit would be lost.
 */
export async function deleteImage(publicId: string): Promise<void> {
  if (!isConfigured) return

  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: 'image' })
  } catch (err) {
    logger.error({ err, publicId }, 'Failed to delete an image from Cloudinary')
  }
}

/** Deletes every image that the new set no longer references. */
export async function deleteRemovedImages(
  before: { publicId: string }[],
  after: { publicId: string }[],
): Promise<void> {
  const kept = new Set(after.map((image) => image.publicId))
  const removed = before.filter((image) => !kept.has(image.publicId))

  await Promise.all(removed.map((image) => deleteImage(image.publicId)))
}
