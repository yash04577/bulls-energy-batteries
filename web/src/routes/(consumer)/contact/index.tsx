import { Link, createFileRoute } from '@tanstack/react-router'
import { Building2, Clock, ExternalLink, Mail, MapPin, Phone } from 'lucide-react'
import { LegalPage, LegalSection } from '@/components/LegalPage'
import { Button } from '@/components/ui/button'
import { MAPS_EMBED_URL, MAPS_URL } from '@/lib/contact'
import {
  BRAND_NAME,
  BUSINESS_HOURS,
  ENTITY_TYPE,
  GRIEVANCE_OFFICER,
  GSTIN,
  LEGAL_NAME,
  PHONES,
  REGISTERED_ADDRESS,
  SUPPORT_EMAIL,
  SUPPORT_EMAIL_HREF,
} from '@/lib/business'
import { canonical, seo } from '@/lib/seo'

/**
 * Razorpay's activation review looks for a reachable phone number, email
 * address and postal address on a page of their own, and the Consumer
 * Protection (E-Commerce) Rules 2020 require the legal name and a named
 * grievance officer alongside them. Hence a full page rather than a line in
 * the footer.
 */
export const Route = createFileRoute('/(consumer)/contact/')({
  head: () => ({
    meta: seo({
      title: 'Contact us',
      description: `Call, email or visit ${BRAND_NAME}: phone numbers, email address, shop location, hours and registered address.`,
      path: '/contact',
    }),
    links: canonical('/contact'),
  }),
  component: ContactPage,
})

function ContactPage() {
  return (
    <LegalPage
      title="Contact us"
      intro={
        <p>
          Call the shop, email us, or come in. For anything about an order, having the order number
          to hand saves a round trip.
        </p>
      }
    >
      <LegalSection heading="Call us">
        <div className="grid gap-3 sm:grid-cols-2">
          {PHONES.map((phone) => (
            <a
              key={phone.href}
              href={phone.href}
              className="group hover:border-primary hover:bg-muted/40 flex items-center gap-3 rounded-xl border p-4 transition-colors"
            >
              <span className="bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-full">
                <Phone className="size-4.5" />
              </span>
              <span>
                <span className="text-foreground group-hover:text-primary block font-medium transition-colors">
                  {phone.display}
                </span>
                <span className="text-muted-foreground text-xs">Tap to call</span>
              </span>
            </a>
          ))}
        </div>
        <p>Phones are answered during shop hours, {BUSINESS_HOURS}.</p>
      </LegalSection>

      <LegalSection heading="Email us">
        <a
          href={SUPPORT_EMAIL_HREF}
          className="group hover:border-primary hover:bg-muted/40 flex items-center gap-3 rounded-xl border p-4 transition-colors sm:max-w-sm"
        >
          <span className="bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-full">
            <Mail className="size-4.5" />
          </span>
          <span>
            <span className="text-foreground group-hover:text-primary block font-medium break-all transition-colors">
              {SUPPORT_EMAIL}
            </span>
            <span className="text-muted-foreground text-xs">We reply within one working day</span>
          </span>
        </a>
        <p>
          The{' '}
          <Link to="/support" className="text-primary font-medium hover:underline">
            support form
          </Link>{' '}
          reaches the same inbox and is the quickest route if you are already signed in.
        </p>
      </LegalSection>

      <LegalSection heading="Visit the shop">
        <div className="flex flex-col gap-4 rounded-xl border p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <MapPin className="text-primary mt-0.5 size-5 shrink-0" />
            <address className="text-sm not-italic">
              {REGISTERED_ADDRESS.map((line, index) => (
                <span
                  key={line}
                  className={index === 0 ? 'text-foreground block font-medium' : 'block'}
                >
                  {line}
                </span>
              ))}
            </address>
          </div>
          <Button asChild className="shrink-0">
            <a href={MAPS_URL} target="_blank" rel="noreferrer noopener">
              Open in Maps
              <ExternalLink className="size-4" />
            </a>
          </Button>
        </div>

        <div className="mt-4 overflow-hidden rounded-xl border">
          <iframe
            src={MAPS_EMBED_URL}
            title={`Map showing the ${BRAND_NAME} shop location`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="h-72 w-full sm:h-80"
            style={{ border: 0 }}
          />
        </div>
      </LegalSection>

      <LegalSection heading="Hours">
        <p className="flex items-center gap-3">
          <Clock className="text-primary size-4 shrink-0" />
          <span className="text-foreground">{BUSINESS_HOURS}</span>
        </p>
        <p>Closed on Sundays and public holidays.</p>
      </LegalSection>

      <LegalSection heading="Business details">
        <div className="flex items-start gap-3 rounded-xl border p-5">
          <Building2 className="text-primary mt-0.5 size-5 shrink-0" />
          <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
            <dt className="text-foreground font-medium">Registered name</dt>
            <dd>{LEGAL_NAME}</dd>

            <dt className="text-foreground font-medium">Constitution</dt>
            <dd className="first-letter:uppercase">{ENTITY_TYPE}</dd>

            {GSTIN ? (
              <>
                <dt className="text-foreground font-medium">GSTIN</dt>
                <dd className="font-mono">{GSTIN}</dd>
              </>
            ) : null}

            <dt className="text-foreground font-medium">Registered address</dt>
            <dd>{REGISTERED_ADDRESS.join(', ')}</dd>
          </dl>
        </div>
      </LegalSection>

      <LegalSection heading="Grievance officer">
        <p>
          In line with the Consumer Protection (E-Commerce) Rules 2020, complaints that our usual
          support has not settled can be escalated to:
        </p>
        <div className="rounded-xl border p-5 text-sm">
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[auto_1fr]">
            {GRIEVANCE_OFFICER.name ? (
              <>
                <dt className="text-foreground font-medium">Name</dt>
                <dd>{GRIEVANCE_OFFICER.name}</dd>
              </>
            ) : null}

            <dt className="text-foreground font-medium">Designation</dt>
            <dd>{GRIEVANCE_OFFICER.designation}</dd>

            <dt className="text-foreground font-medium">Email</dt>
            <dd>
              <a
                href={`mailto:${GRIEVANCE_OFFICER.email}`}
                className="text-primary break-all hover:underline"
              >
                {GRIEVANCE_OFFICER.email}
              </a>
            </dd>

            <dt className="text-foreground font-medium">Phone</dt>
            <dd>
              <a href={GRIEVANCE_OFFICER.phone.href} className="text-primary hover:underline">
                {GRIEVANCE_OFFICER.phone.display}
              </a>
            </dd>

            <dt className="text-foreground font-medium">Address</dt>
            <dd>{REGISTERED_ADDRESS.join(', ')}</dd>
          </dl>
        </div>
        <p>
          Complaints are acknowledged within 48 hours and resolved within one month of receipt.
          Please mark the subject line &ldquo;Grievance&rdquo; and include your order number.
        </p>
      </LegalSection>

      <LegalSection heading="A note on safety">
        <p>
          Nobody from {BRAND_NAME} will ever ask you for an OTP, a card number, a UPI PIN or remote
          access to your phone. We take payment only through the checkout on this website. If
          someone contacts you claiming otherwise, it is not us. Please tell us on the numbers
          above.
        </p>
      </LegalSection>
    </LegalPage>
  )
}
