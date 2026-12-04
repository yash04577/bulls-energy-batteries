import { Link, createFileRoute } from '@tanstack/react-router'
import { LegalPage, LegalSection } from '@/components/LegalPage'
import {
  BRAND_NAME,
  BUSINESS_HOURS,
  PRIMARY_PHONE,
  STORE_ADDRESS,
  SUPPORT_EMAIL,
  SUPPORT_EMAIL_HREF,
} from '@/lib/business'
import { canonical, seo } from '@/lib/seo'

export const Route = createFileRoute('/(consumer)/shipping-policy/')({
  head: () => ({
    meta: seo({
      title: 'Shipping & Delivery Policy',
      description: `How ${BRAND_NAME} dispatches and delivers lithium cells and packs across India, and how long it takes.`,
      path: '/shipping-policy',
    }),
    links: canonical('/shipping-policy'),
  }),
  component: () => (
    <LegalPage
      title="Shipping & Delivery Policy"
      intro={
        <p>
          How your order gets to you, what it costs, and how long it takes. Lithium cells travel
          under rules of their own, so this page is worth a read before you order.
        </p>
      }
    >
      <LegalSection heading="Where we deliver">
        <p>
          We deliver anywhere in India that our courier partners reach. We do not ship
          internationally, and we cannot deliver to a PO box.
        </p>
        <p>
          A few remote pin codes are not served for lithium batteries at all. If yours is one of
          them we will tell you within one working day of your order and refund it in full.
        </p>
      </LegalSection>

      <LegalSection heading="Delivery charges">
        <p>
          <strong>Delivery is free.</strong> No shipping charge, handling fee, packing fee or
          surcharge is added at checkout: the total you see is the total you pay, and it is simply
          the sum of the items in your order.
        </p>
      </LegalSection>

      <LegalSection heading="Dispatch">
        <p>
          Orders are packed and handed to the courier within <strong>2 working days</strong> of
          payment. Orders placed on a Sunday or a public holiday are processed the next working day.
        </p>
        <p>
          If an item needs capacity matching or grouping before dispatch, allow{' '}
          <strong>2 extra working days</strong>.
        </p>
      </LegalSection>

      <LegalSection heading="How long delivery takes">
        <p>Counting from dispatch, not from when you ordered:</p>
        <ul className="ml-5 flex list-disc flex-col gap-1.5">
          <li>
            <strong>Uttarakhand and nearby districts of western UP:</strong> 2 to 3 working days.
          </li>
          <li>
            <strong>Delhi NCR and the northern plains:</strong> 3 to 5 working days.
          </li>
          <li>
            <strong>Rest of India:</strong> 5 to 8 working days.
          </li>
          <li>
            <strong>The north-east, Jammu &amp; Kashmir, Ladakh, and island territories:</strong> 8
            to 12 working days.
          </li>
        </ul>
        <p>
          These are good-faith estimates based on how our couriers usually perform, not guarantees.
          Festivals, weather, strikes and road closures all add time, and lithium consignments are
          occasionally held for extra checks in transit.
        </p>
      </LegalSection>

      <LegalSection heading="Tracking">
        <p>
          We send the courier name and tracking number by email and by phone or WhatsApp once your
          parcel is collected, usually on the day of dispatch. Tracking can take up to 24 hours to
          start showing movement.
        </p>
        <p>
          Your order status is also on your{' '}
          <Link to="/orders" className="text-primary font-medium hover:underline">
            orders page
          </Link>
          .
        </p>
      </LegalSection>

      <LegalSection heading="How lithium cells travel">
        <p>
          Lithium cells and assembled packs are classed as dangerous goods. They travel by{' '}
          <strong>surface transport only</strong>, road or rail, in line with Indian regulations,
          and cannot be sent by air at any price. That is why a parcel to a far corner of the
          country takes longer than you might expect from another shop.
        </p>
        <p>
          Cells arrive at a <strong>partial state of charge</strong>, typically around 30 to 50 per
          cent, because regulations require it and because it is how cells store best. This is
          normal and safe. Charge them fully before first use, with a charger that matches the
          chemistry and voltage.
        </p>
        <p>
          We pack cells in individual holders or sleeves so terminals cannot touch, with the outer
          carton marked as the rules require. Please keep the packaging until you are satisfied with
          the order; a return needs it.
        </p>
      </LegalSection>

      <LegalSection heading="Delivery addresses and failed attempts">
        <p>
          Please check your address and phone number before paying; we dispatch to exactly what you
          entered, and we cannot change an address after dispatch. Keep your phone reachable:
          couriers carrying battery consignments generally call before delivering.
        </p>
        <p>
          Couriers make <strong>up to three attempts</strong>. If all three fail, or the address was
          wrong, the parcel comes back to us. We will contact you to arrange re-delivery, for which
          the courier&rsquo;s charge is payable by you, or refund the order less the courier&rsquo;s
          return charge if you would rather not continue.
        </p>
      </LegalSection>

      <LegalSection heading="Checking your parcel">
        <p>
          Open and check the contents within <strong>48 hours of delivery</strong>, and tell us
          within that window if anything is damaged, missing or wrong, with photographs of the item
          and the packaging. See the{' '}
          <Link to="/refund-policy" className="text-primary font-medium hover:underline">
            Refund &amp; Cancellation Policy
          </Link>
          . If an outer carton arrives visibly crushed or wet, photograph it before opening, and
          refuse it if the courier will let you.
        </p>
      </LegalSection>

      <LegalSection heading="Collecting from the shop">
        <p>
          You are welcome to collect your order from the counter instead, at no charge and usually
          the same day. Choose it by telling us after you order. We are at {STORE_ADDRESS}, open{' '}
          {BUSINESS_HOURS}. Please bring your order number.
        </p>
      </LegalSection>

      <LegalSection heading="Questions about a delivery">
        <p>
          Call {PRIMARY_PHONE.display} or write to{' '}
          <a href={SUPPORT_EMAIL_HREF} className="text-primary font-medium hover:underline">
            {SUPPORT_EMAIL}
          </a>{' '}
          with your order number.
        </p>
      </LegalSection>
    </LegalPage>
  ),
})
