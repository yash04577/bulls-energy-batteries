import { pino } from 'pino'
import { env, isProduction, isTest } from './env'

export const logger = pino({
  level: isTest ? 'silent' : isProduction ? 'info' : 'debug',
  base: { env: env.NODE_ENV },
  // Never log secrets or full payment payloads (CLAUDE.md section 7).
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers["x-razorpay-signature"]',
      'password',
      'passwordHash',
      'token',
    ],
    censor: '[redacted]',
  },
  ...(isProduction
    ? {}
    : {
        transport: {
          target: 'pino-pretty',
          options: { colorize: true, translateTime: 'HH:MM:ss', ignore: 'pid,hostname,env' },
        },
      }),
})

export type Logger = typeof logger
