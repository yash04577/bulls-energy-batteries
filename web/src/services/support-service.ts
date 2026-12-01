import type { MessageResponse, SupportMessageRequest } from '@store/shared'
import { apiClient } from '@/lib/api-client'

/**
 * Support contact form — route 19 in shared/API.md.
 *
 * Not anonymous: the route works signed out, but when a token is present the
 * API links the message to that account.
 */
export const supportService = {
  /** POST /support — rate limited. */
  async sendMessage(body: SupportMessageRequest): Promise<MessageResponse> {
    return apiClient.post<MessageResponse>('/support', { body })
  },
}
