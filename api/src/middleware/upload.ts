import multer from 'multer'
import type { ErrorRequestHandler, RequestHandler } from 'express'
import { AppError } from '../utils/app-error'

/**
 * Image upload for the admin product form (route 24).
 *
 * Memory storage: the file goes straight on to Cloudinary, so it never needs
 * to touch the API's disk. The 5MB cap is enforced by multer before the body
 * is fully read, so an oversized upload is cut off rather than buffered.
 */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']

/** Thrown by the file filter and recognised below; multer wraps it as-is. */
class UnsupportedFileTypeError extends Error {}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      callback(new UnsupportedFileTypeError(file.mimetype))
      return
    }
    callback(null, true)
  },
})

/** Reads a single image from the `file` field. */
export const uploadSingleImage: RequestHandler = upload.single('file')

/**
 * Turns multer's own errors into the API's envelope. Mounted immediately after
 * the upload middleware, because multer rejects before any route handler runs.
 */
export const uploadErrorHandler: ErrorRequestHandler = (err, _req, _res, next) => {
  if (err instanceof UnsupportedFileTypeError) {
    next(
      new AppError(400, 'UNSUPPORTED_FILE_TYPE', 'Please upload an image (JPEG, PNG, WebP or GIF).'),
    )
    return
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      next(new AppError(400, 'FILE_TOO_LARGE', 'That image is too large. The limit is 5MB.'))
      return
    }
    next(new AppError(400, 'BAD_REQUEST', `Upload rejected: ${err.message}`))
    return
  }

  next(err)
}
