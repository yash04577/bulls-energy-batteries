import { Link, createFileRoute } from '@tanstack/react-router'
import { LegalPage, LegalSection } from '@/components/LegalPage'
import {
  BRAND_NAME,
  BUSINESS_HOURS,
  ENTITY_TYPE,
  GSTIN,
  LEGAL_NAME,
  PLACE_OF_BUSINESS,
  REGISTERED_ADDRESS,
  SUPPORT_EMAIL,
  SUPPORT_EMAIL_HREF,
} from '@/lib/business'
import { canonical, seo } from '@/lib/seo'

/**
 * Razorpay's business-website settings ask for an "About us" URL alongside
 * the policy pages, and the review checks that the site names a real trading
 * business rather than an anonymous storefront.
 */
export const Route = createFileRoute('/(consumer)/about/')({
  head: () => ({
    meta: seo({
      title: 'About us',
      description: `${BRAND_NAME} is a battery shop in ${PLACE_OF_BUSINESS}, selling lithium cells, packs, chargers and pack-building parts across India.`,
      path: '/about',
    }),
    links: canonical('/about'),
  }),
  component: () => (
    <LegalPage
      title={`About ${BRAND_NAME}`}
      intro={
        <p>
          We are a battery shop in {PLACE_OF_BUSINESS}. We sell lithium cells, assembled packs,
          chargers, BMS boards and the parts people need to build packs of their own, over the
          counter to people who walk in, and through this website to the rest of India.
        </p>
      }
    >
      <LegalSection heading="What we sell">
        <p>
          Cylindrical and prismatic lithium cells in the sizes builders actually use, LiFePO4 cells
          for solar and backup banks, assembled and tested packs, chargers matched to each chemistry
          and voltage, BMS boards, nickel strip, holders, insulators and the rest of the small
          hardware a build needs.
        </p>
        <p>
          We stock cells from established manufacturers through authorised distributors. We do not
          sell recovered, re-wrapped or relabelled cells, and we do not claim capacities a cell
          cannot hold.
        </p>
      </LegalSection>

      <LegalSection heading="Who buys from us">
        <p>
          E-rickshaw and e-bike owners replacing a tired pack, workshops that build packs for
          customers, solar installers putting together storage banks, equipment repairers, and
          hobbyists on their first build. The last group is the one we spend the most time with, and
          we would rather talk someone out of the wrong cell than sell it to them.
        </p>
      </LegalSection>

      <LegalSection heading="How we work">
        <p>
          The shop came first and the website came after, so the way we trade online is the way we
          trade at the counter. Prices are the same either way, in whole rupees, inclusive of tax,
          with no delivery charge and nothing added at the last step. Stock shown on the site is
          stock on our shelves. Delivery is arranged with you after the order rather than quoted by
          an algorithm, because lithium consignments travel by surface transport and the route
          matters.
        </p>
        <p>
          If you tell us what you are building (the voltage, the current you need, the space you
          have), we will tell you what fits, including when the answer is that nothing we stock
          does. Advice is free and it is not a sales pitch.
        </p>
      </LegalSection>

      <LegalSection heading="On safety">
        <p>
          Lithium cells hold a lot of energy and are unforgiving of mistakes. We pack them properly,
          ship them at the partial charge the rules require, and say plainly what a cell can and
          cannot do. We ask the same care in return: match the charger to the chemistry, use a
          proper BMS, and do not mix old cells with new ones. The{' '}
          <Link to="/support" className="text-primary font-medium hover:underline">
            support page
          </Link>{' '}
          answers the questions we get asked most, and the phone is quicker than either of us would
          expect.
        </p>
      </LegalSection>

      <LegalSection heading="Payments">
        <p>
          Online payments are processed by Razorpay, so you can pay by UPI, card, net banking or
          wallet. We never see your card or UPI details. Refunds go back the way the payment came,
          on the timeline set out in the{' '}
          <Link to="/refund-policy" className="text-primary font-medium hover:underline">
            Refund &amp; Cancellation Policy
          </Link>
          .
        </p>
      </LegalSection>

      <LegalSection heading="Business details">
        <dl className="grid gap-x-6 gap-y-2 rounded-xl border p-5 text-sm sm:grid-cols-[auto_1fr]">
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

          <dt className="text-foreground font-medium">Address</dt>
          <dd>{REGISTERED_ADDRESS.join(', ')}</dd>

          <dt className="text-foreground font-medium">Hours</dt>
          <dd>{BUSINESS_HOURS}</dd>

          <dt className="text-foreground font-medium">Email</dt>
          <dd>
            <a href={SUPPORT_EMAIL_HREF} className="text-primary break-all hover:underline">
              {SUPPORT_EMAIL}
            </a>
          </dd>
        </dl>
        <p>
          Phone numbers, a map and our grievance officer&rsquo;s details are on the{' '}
          <Link to="/contact" className="text-primary font-medium hover:underline">
            contact page
          </Link>
          .
        </p>
      </LegalSection>
    </LegalPage>
  ),
})
