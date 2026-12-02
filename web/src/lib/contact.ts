/**
 * Business contact details, in one place because the header strip, the
 * footer and the contact page all show them and must not drift apart.
 */

export interface PhoneNumber {
  /** Formatted for reading. */
  display: string
  /** E.164, for the `tel:` href. */
  href: string
}

export const PHONES: readonly PhoneNumber[] = [
  { display: '+91 94527 27735', href: 'tel:+919452727735' },
  { display: '+91 91053 33377', href: 'tel:+919105333377' },
]

/** Google Maps pin for the shop. */
export const MAPS_URL = 'https://maps.app.goo.gl/7H25y3RVwWZjdyq9A'

export const WHATSAPP_URL = 'https://wa.me/919452727735'

export const BUSINESS_HOURS = 'Mon–Sat, 10:00–18:00 IST'
