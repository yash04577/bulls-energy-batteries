import { Link } from '@tanstack/react-router'
import { Logo } from './Logo'

const POLICY_LINKS = [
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

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[2fr_1fr_1fr] lg:px-8">
        <div>
          <Logo />
          <p className="text-muted-foreground mt-4 max-w-xs text-sm">
            Lithium cells, battery packs, chargers and pack-building parts, shipped across India.
          </p>
        </div>

        <nav aria-labelledby="footer-shop">
          <h2 id="footer-shop" className="text-sm font-medium">
            Shop
          </h2>
          <ul className="mt-4 flex flex-col gap-3">
            {SHOP_LINKS.map((link) => (
              <li key={link.to}>
                <Link
                  to={link.to}
                  className="text-muted-foreground hover:text-foreground text-sm transition-colors"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-labelledby="footer-legal">
          <h2 id="footer-legal" className="text-sm font-medium">
            Legal
          </h2>
          <ul className="mt-4 flex flex-col gap-3">
            {POLICY_LINKS.map((link) => (
              <li key={link.to}>
                <Link
                  to={link.to}
                  className="text-muted-foreground hover:text-foreground text-sm transition-colors"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="border-t">
        <div className="text-muted-foreground mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>&copy; {new Date().getFullYear()} Bulls Energy. All rights reserved.</p>
          <p>Prices in INR, inclusive of taxes.</p>
        </div>
      </div>
    </footer>
  )
}
