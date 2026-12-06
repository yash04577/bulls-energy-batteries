import { SELLER } from '@store/shared'
import {
  BUSINESS_HOURS,
  MAPS_EMBED_URL,
  MAPS_URL,
  PHONES,
  STORE_ADDRESS,
  WHATSAPP_URL,
} from './contact'

export const BRAND_NAME = 'Bulls Energy'
export const LEGAL_NAME = 'Bulls Energy'
export const ENTITY_TYPE = 'Partnership firm'

export const PLACE_OF_BUSINESS = 'Rudrapur, Uttarakhand, India'

export const REGISTERED_ADDRESS: readonly string[] = [
  'Bulls Energy',
  'Janta Inter College Road, near Shree Ram Coaching',
  'Adarsh Colony, Rudrapur',
  'Udham Singh Nagar, Uttarakhand 263153',
  'India',
]

export const SUPPORT_EMAIL = 'praveenpatel93@gmail.com'
export const SUPPORT_EMAIL_HREF = `mailto:${SUPPORT_EMAIL}`
/**
 * Re-exported from `@store/shared` rather than typed again here: the invoice
 * PDF prints the same number, and two copies of a GSTIN is two places for it
 * to go stale.
 */
export const GSTIN: string | null = SELLER.gstin

export const GRIEVANCE_OFFICER: {
  name: string | null
  designation: string
  email: string
  phone: (typeof PHONES)[number]
} = {
  name: 'Praveen Patel',
  designation: 'Grievance Officer',
  email: SUPPORT_EMAIL,
  phone: PHONES[0],
}

export const PRIMARY_PHONE = PHONES[0]
export const POLICY_UPDATED = '4 December 2026'

export const BUSINESS_SUMMARY =
  'lithium cells, battery packs, chargers and pack-building components'

export { BUSINESS_HOURS, MAPS_EMBED_URL, MAPS_URL, PHONES, STORE_ADDRESS, WHATSAPP_URL }
