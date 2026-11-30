import bcrypt from 'bcrypt'
import { isTest } from '../config/env'

/**
 * bcrypt cost. CLAUDE.md section 7 asks for 10 or more; 12 is the sensible
 * 2026 default. Tests drop to the minimum because the suite hashes a password
 * for nearly every fixture and 12 rounds would dominate its runtime.
 */
export const BCRYPT_ROUNDS = isTest ? 4 : 12

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_ROUNDS)
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash)
}
