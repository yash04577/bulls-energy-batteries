import { Link, createFileRoute } from '@tanstack/react-router'
import { Clock, ExternalLink, MapPin, Phone } from 'lucide-react'
import { LegalPage, LegalSection } from '@/components/LegalPage'
import { Button } from '@/components/ui/button'
import { BUSINESS_HOURS, MAPS_EMBED_URL, MAPS_URL, PHONES, STORE_ADDRESS } from '@/lib/contact'
import { canonical, seo } from '@/lib/seo'

/**
 * Razorpay requires reachable contact details alongside the policy pages, so
 * this is a page of its own rather than a line in the footer.
 */
export const Route = createFileRoute('/(consumer)/contact/')({
  head: () => ({
    meta: seo({
      title: 'Contact us',
      description: 'Call Bulls Energy or visit the store — phone numbers, location and hours.',
      path: '/contact',
    }),
    links: canonical('/contact'),
  }),
  component: () => (
    <LegalPage
      title="Contact us"
      notice={
        <>
          <strong>TODO: add the registered postal address.</strong> The phone numbers, location
          and hours below are real; the full registered business address still has to be written
          out here before enabling live payments.
        </>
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
      </LegalSection>

      <LegalSection heading="Visit the store">
        <div className="flex flex-col gap-4 rounded-xl border p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <MapPin className="text-primary mt-0.5 size-5 shrink-0" />
            <div>
              <p className="text-foreground font-medium">Bulls Energy</p>
              <p className="text-muted-foreground text-sm">{STORE_ADDRESS}</p>
            </div>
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
            title="Map showing the Bulls Energy store location"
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
      </LegalSection>

      <LegalSection heading="Questions about an order">
        <p>
          The quickest route is the{' '}
          <Link to="/support" className="text-primary font-medium hover:underline">
            support form
          </Link>
          , which reaches the same inbox. Include your order number and we will usually reply within
          one working day.
        </p>
      </LegalSection>
    </LegalPage>
  ),
})
