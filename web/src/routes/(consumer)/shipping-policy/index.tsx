import { createFileRoute } from '@tanstack/react-router'
import { LegalPage, LegalSection } from '@/components/LegalPage'
import { canonical, seo } from '@/lib/seo'

export const Route = createFileRoute('/(consumer)/shipping-policy/')({
  head: () => ({
    meta: seo({
      title: 'Shipping Policy',
      description: 'How Bulls Energy dispatches and delivers orders across India.',
      path: '/shipping-policy',
    }),
    links: canonical('/shipping-policy'),
  }),
  component: () => (
    <LegalPage title="Shipping Policy">
      <LegalSection heading="Where we deliver">
        <p>We deliver across India. We do not currently ship internationally.</p>
      </LegalSection>
      <LegalSection heading="Delivery charges">
        <p>
          No delivery charge is added at checkout. The total you pay is the total for the items in
          your order. Delivery is arranged with you after the order is placed.
        </p>
      </LegalSection>
      <LegalSection heading="Dispatch and delivery times">
        <p>
          Orders are dispatched within two working days of payment. Delivery typically takes a
          further three to seven working days depending on your location. We will share tracking
          details once your order is on its way. These are estimates, not guarantees.
        </p>
      </LegalSection>
      <LegalSection heading="How lithium cells travel">
        <p>
          Lithium cells and packs are shipped by surface transport in line with Indian regulations
          for lithium batteries; they cannot be sent by air. Cells ship at a partial state of
          charge, which is normal and safe — charge them fully before first use.
        </p>
      </LegalSection>
      <LegalSection heading="Incorrect addresses">
        <p>
          Please check your delivery address before paying. If a parcel is returned to us because
          the address was wrong or nobody was available, we will contact you to arrange re-delivery
          at your cost.
        </p>
      </LegalSection>
    </LegalPage>
  ),
})
