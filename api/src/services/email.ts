import { Resend } from 'resend'
import { env, webOrigins } from '../config/env'
import { logger } from '../config/logger'

/**
 * Transactional email via Resend.
 *
 * Email is not configured in every environment (and never in tests), so a
 * missing key is a logged warning rather than a failure. The alternative —
 * throwing — would make `POST /auth/forgot-password` behave differently for a
 * registered address than an unregistered one, which is exactly the account
 * enumeration that route exists to avoid.
 */

const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null

export interface SendEmailOptions {
  to: string
  subject: string
  html: string
  text: string
}

export async function sendEmail(options: SendEmailOptions): Promise<void> {
  if (!resend || !env.EMAIL_FROM) {
    logger.warn(
      { to: options.to, subject: options.subject },
      'Email not sent: set RESEND_API_KEY and EMAIL_FROM to enable delivery',
    )
    return
  }

  const { error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to: options.to,
    subject: options.subject,
    html: options.html,
    text: options.text,
  })

  if (error) {
    throw new Error(`Resend refused the message: ${error.message}`, { cause: error })
  }
}

/** The origin links in emails point at. WEB_ORIGIN may list several; the first is canonical. */
function webOrigin(): string {
  return webOrigins[0] ?? 'http://localhost:3000'
}

export function buildResetUrl(token: string): string {
  return `${webOrigin()}/reset-password?token=${encodeURIComponent(token)}`
}

/** Minimal escaping for the one user-controlled value that goes into the HTML. */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export async function sendPasswordResetEmail(options: {
  to: string
  name: string
  token: string
}): Promise<void> {
  const url = buildResetUrl(options.token)
  const name = escapeHtml(options.name)

  await sendEmail({
    to: options.to,
    subject: 'Reset your password',
    text:
      `Hi ${options.name},\n\n` +
      `Use this link to choose a new password. It expires in 30 minutes and ` +
      `works only once:\n\n${url}\n\n` +
      `If you did not ask to reset your password, you can ignore this email.\n`,
    html:
      `<p>Hi ${name},</p>` +
      `<p>Use this link to choose a new password. It expires in 30 minutes and works only once.</p>` +
      `<p><a href="${url}">Reset your password</a></p>` +
      `<p>If you did not ask to reset your password, you can ignore this email.</p>`,
  })
}
