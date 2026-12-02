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

/** As printed on the shop's Google Maps listing. */
export const STORE_ADDRESS =
  'Janta Inter College Road, near Shree Ram Coaching, Adarsh Colony, Rudrapur, Uttarakhand 263153'

/**
 * Embeds the same pin as `MAPS_URL` without a Google Maps API key — there is
 * no `GOOGLE_MAPS_*` env var (CLAUDE.md section 10), so this uses the
 * keyless `output=embed` iframe endpoint rather than the official Embed API.
 */
export const MAPS_EMBED_URL = `https://maps.google.com/maps?q=${encodeURIComponent(
  `Bulls Energy Lithium Battery, ${STORE_ADDRESS}`,
)}&output=embed`

export const WHATSAPP_URL = 'https://wa.me/919452727735'

export const BUSINESS_HOURS = 'Mon–Sat, 10:00–18:00 IST'
