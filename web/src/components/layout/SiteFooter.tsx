import { Link } from '@tanstack/react-router'
import { Clock, Mail, MapPin, Phone } from 'lucide-react'
import {
  BUSINESS_HOURS,
  LEGAL_NAME,
  MAPS_URL,
  PHONES,
  SUPPORT_EMAIL,
  SUPPORT_EMAIL_HREF,
} from '@/lib/business'
import { Logo } from './Logo'

const POLICY_LINKS = [
  { to: '/about', label: 'About us' },
  { to: '/terms', label: 'Terms & Conditions' },
  { to: '/privacy', label: 'Privacy Policy' },
  { to: '/refund-policy', label: 'Refund & Cancellation' },
  { to: '/shipping-policy', label: 'Shipping Policy' },
  { to: '/contact', label: 'Contact us' },
] as const

const SHOP_LINKS = [
  { to: '/products', label: 'All products' },
  { to: '/orders', label: 'My orders' },
  { to: '/support', label: 'Support' },
] as const

const linkClass =
  'text-muted-foreground hover:text-primary text-sm transition-colors inline-flex items-center gap-2'

export function SiteFooter() {
  return (
    <footer className="bg-muted/30 mt-20 border-t">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1.2fr] lg:px-8">
        <div>
          <Logo />
          <p className="text-muted-foreground mt-4 max-w-xs text-sm">
            Lithium cells, battery packs, chargers and pack-building parts, shipped across India.
          </p>
        </div>

        <nav aria-labelledby="footer-shop">
          <h2 id="footer-shop" className="text-sm font-semibold">
            Shop
          </h2>
          <ul className="mt-4 flex flex-col gap-3">
            {SHOP_LINKS.map((link) => (
              <li key={link.to}>
                <Link to={link.to} className={linkClass}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-labelledby="footer-legal">
          <h2 id="footer-legal" className="text-sm font-semibold">
            Legal
          </h2>
          <ul className="mt-4 flex flex-col gap-3">
            {POLICY_LINKS.map((link) => (
              <li key={link.to}>
                <Link to={link.to} className={linkClass}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <section aria-labelledby="footer-contact">
          <h2 id="footer-contact" className="text-sm font-semibold">
            Get in touch
          </h2>
          <ul className="mt-4 flex flex-col gap-3">
            <li>
              <a href={SUPPORT_EMAIL_HREF} className={linkClass}>
                <Mail className="text-primary size-4 shrink-0" />
                <span className="break-all">{SUPPORT_EMAIL}</span>
              </a>
            </li>
            {PHONES.map((phone) => (
              <li key={phone.href}>
                <a href={phone.href} className={linkClass}>
                  <Phone className="text-primary size-4 shrink-0" />
                  {phone.display}
                </a>
              </li>
            ))}
            <li>
              <a href={MAPS_URL} target="_blank" rel="noreferrer noopener" className={linkClass}>
                <MapPin className="text-primary size-4 shrink-0" />
                Find our store
              </a>
            </li>
            <li className="text-muted-foreground inline-flex items-center gap-2 text-sm">
              <Clock className="text-primary size-4 shrink-0" />
              {BUSINESS_HOURS}
            </li>
          </ul>
        </section>
      </div>

      <div className="bg-brand-ink text-brand-ink-foreground">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            &copy; {new Date().getFullYear()} {LEGAL_NAME}. All rights reserved.
          </p>
          <p className="text-brand-ink-foreground/70">Prices in INR, inclusive of taxes.</p>
        </div>
      </div>
    </footer>
  )
}
