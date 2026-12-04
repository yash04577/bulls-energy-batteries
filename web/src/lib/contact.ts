export interface PhoneNumber {
  display: string
  href: string
}

export const PHONES: readonly PhoneNumber[] = [
  { display: '+91 94527 27735', href: 'tel:+919452727735' },
  { display: '+91 91053 33377', href: 'tel:+919105333377' },
]

export const MAPS_URL = 'https://maps.app.goo.gl/7H25y3RVwWZjdyq9A'

export const STORE_ADDRESS =
  'Janta Inter College Road, near Shree Ram Coaching, Adarsh Colony, Rudrapur, Uttarakhand 263153'

export const MAPS_EMBED_URL = `https://maps.google.com/maps?q=${encodeURIComponent(
  `Bulls Energy Lithium Battery, ${STORE_ADDRESS}`,
)}&output=embed`

export const WHATSAPP_URL = 'https://wa.me/919452727735'

export const BUSINESS_HOURS = 'Mon–Sat, 10:00–18:00 IST'
