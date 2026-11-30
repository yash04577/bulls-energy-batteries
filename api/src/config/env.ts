import 'dotenv/config'
import { z } from 'zod'

/**
 * Environment contract for the API.
 *
 * Variables are required as soon as the code that needs them exists, so a
 * misconfigured deploy fails at boot rather than on the first request
 * (CLAUDE.md section 10). Services not wired up yet (Cloudinary, Resend,
 * Razorpay) stay optional until their task lands — the full list is in
 * `.env.example`.
 */

/**
 * Tests get a working default instead of a hard requirement: the suite runs
 * against an in-memory Mongo whose URI is only known at runtime, and signing
 * tokens in tests should not need a real secret on the machine.
 */
const isTestEnv = process.env.NODE_ENV === 'test'

function requiredUnlessTest(testFallback: string, minLength = 1) {
  return isTestEnv
    ? z.string().min(1).default(testFallback)
    : z.string().min(minLength, `must be set (at least ${minLength} characters) — see api/.env.example`)
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  WEB_ORIGIN: z.string().min(1).default('http://localhost:3000'),

  MONGODB_URI: requiredUnlessTest('mongodb://127.0.0.1:27017/store-test'),

  /** Long enough that the signing key is not the weak link. */
  JWT_SECRET: requiredUnlessTest('test-jwt-secret-not-for-production-use-only', 32),
  JWT_EXPIRES_IN: z.string().default('7d'),

  // Not wired up yet. Each becomes required in the task that uses it.
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),

  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),

  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),

  /** Only the seed script reads these; it validates them itself. */
  ADMIN_SEED_EMAIL: z.string().optional(),
  ADMIN_SEED_PASSWORD: z.string().optional(),
})

export type Env = z.infer<typeof envSchema>

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env)

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n')

    // Logger depends on env, so this one failure path uses console directly.
    console.error(
      `\nInvalid API environment configuration:\n${details}\n\n` +
        `Copy api/.env.example to api/.env and fill in the missing values.\n`,
    )
    process.exit(1)
  }

  return parsed.data
}

export const env = loadEnv()

export const isProduction = env.NODE_ENV === 'production'
export const isTest = env.NODE_ENV === 'test'

/** Comma-separated list of allowed web origins, for CORS. */
export const webOrigins = env.WEB_ORIGIN.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)
