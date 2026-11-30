import type { Request, Response } from 'express'
import type { ApiSuccess, MessageResponse, SupportMessageRequest } from '@store/shared'
import { logger } from '../config/logger'
import { validBody } from '../middleware/validate'
import { SupportMessageModel } from '../models/support-message'
import { sendSupportMessageEmail } from '../services/email'

/** Route 19: the public contact form. Rate limited, and works signed out. */
export async function createSupportMessage(req: Request, res: Response): Promise<void> {
  const body = validBody<SupportMessageRequest>(req)

  // `optionalAuth` sets this when the sender happened to be signed in.
  const user = req.user

  const message = await SupportMessageModel.create({
    name: body.name,
    email: body.email,
    subject: body.subject,
    message: body.message,
    ...(user ? { user: user._id } : {}),
  })

  try {
    await sendSupportMessageEmail({
      name: body.name,
      email: body.email,
      subject: body.subject,
      message: body.message,
      ...(user ? { userId: user._id.toString() } : {}),
    })
  } catch (err) {
    // The message is already saved, so a mail failure must not lose it or
    // tell the sender their message did not get through.
    logger.error(
      { err, supportMessageId: message._id.toString() },
      'Failed to forward a support message',
    )
  }

  const response: ApiSuccess<MessageResponse> = {
    data: { message: 'Thanks for getting in touch. We will reply by email soon.' },
  }
  res.status(201).json(response)
}
