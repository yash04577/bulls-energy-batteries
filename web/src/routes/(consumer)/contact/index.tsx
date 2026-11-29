import { Link, createFileRoute } from '@tanstack/react-router'
import { Clock, Mail, MapPin, Phone } from 'lucide-react'
import { LegalPage, LegalSection } from '@/components/LegalPage'
import { canonical, seo } from '@/lib/seo'

/**
 * Razorpay requires reachable contact details alongside the policy pages, so
 * this is a page of its own rather than a line in the footer.
 */
export const Route = createFileRoute('/(consumer)/contact/')({
  head: () => ({
    meta: seo({
      title: 'Contact us',
      description: 'How to reach Bulls Energy by email, phone or post.',
      path: '/contact',
    }),
    links: canonical('/contact'),
  }),
  component: () => (
    <LegalPage title="Contact us">
      <LegalSection heading="Get in touch">
        <ul className="flex flex-col gap-3 not-italic">
          <li className="flex items-start gap-3">
            <Mail className="text-primary mt-0.5 size-4 shrink-0" />
            <span>
              <strong className="text-foreground">Email</strong>
              <br />
              support@example.com
            </span>
          </li>
          <li className="flex items-start gap-3">
            <Phone className="text-primary mt-0.5 size-4 shrink-0" />
            <span>
              <strong className="text-foreground">Phone</strong>
              <br />
              +91 00000 00000
            </span>
          </li>
          <li className="flex items-start gap-3">
            <MapPin className="text-primary mt-0.5 size-4 shrink-0" />
            <span>
              <strong className="text-foreground">Registered address</strong>
              <br />
              TODO: your registered business address
              <br />
              City, State, PIN
            </span>
          </li>
          <li className="flex items-start gap-3">
            <Clock className="text-primary mt-0.5 size-4 shrink-0" />
            <span>
              <strong className="text-foreground">Hours</strong>
              <br />
              Monday to Saturday, 10:00–18:00 IST
            </span>
          </li>
        </ul>
      </LegalSection>
      <LegalSection heading="Questions about an order">
        <p>
          The quickest route is the{' '}
          <Link to="/support" className="text-primary hover:underline">
            support form
          </Link>
          , which reaches the same inbox. Include your order number and we will usually reply within
          one working day.
        </p>
      </LegalSection>
    </LegalPage>
  ),
})
