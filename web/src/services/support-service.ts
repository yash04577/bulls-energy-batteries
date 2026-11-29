import type { MessageResponse, SupportMessageRequest } from '@store/shared'
import { mockDelay } from './mock-utils'

/**
 * Support contact form. Signature is final — Phase 3 swaps the body for an
 * `apiClient` call against route 19 in shared/API.md.
 */
export const supportService = {
  /** POST /support — rate limited on the real API. */
  async sendMessage(_body: SupportMessageRequest): Promise<MessageResponse> {
    await mockDelay(500, 900)
    return { message: 'Thanks for getting in touch. We usually reply within one working day.' }
  },
}
