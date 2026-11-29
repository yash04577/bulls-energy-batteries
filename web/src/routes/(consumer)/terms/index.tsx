import { createFileRoute } from '@tanstack/react-router'
import { LegalPage, LegalSection } from '@/components/LegalPage'
import { canonical, seo } from '@/lib/seo'

export const Route = createFileRoute('/(consumer)/terms/')({
  head: () => ({
    meta: seo({
      title: 'Terms & Conditions',
      description: 'The terms that apply when you buy from Bulls Energy.',
      path: '/terms',
    }),
    links: canonical('/terms'),
  }),
  component: () => (
    <LegalPage title="Terms & Conditions">
      <LegalSection heading="1. Who we are">
        <p>
          Bulls Energy sells lithium cells, battery packs, chargers and pack-building components in
          India. By placing an order you accept these terms.
        </p>
      </LegalSection>
      <LegalSection heading="2. Orders and pricing">
        <p>
          All prices are in Indian Rupees and inclusive of applicable taxes. The price charged is
          the price calculated by us at the time the order is created; a price shown elsewhere does
          not override it. We may decline or cancel an order if an item is mispriced or unavailable,
          and will refund any amount taken in full.
        </p>
      </LegalSection>
      <LegalSection heading="3. Safety and intended use">
        <p>
          Lithium cells are sold for assembly and use by people competent to handle them. Do not
          short, puncture, over-discharge, charge beyond the rated voltage, or use a charger
          intended for a different chemistry. You are responsible for the safety of any pack you
          build. We are not liable for damage or injury caused by misuse or by an unsuitable charger
          or BMS.
        </p>
      </LegalSection>
      <LegalSection heading="4. Delivery">
        <p>
          Delivery is arranged after checkout and is described in the Shipping Policy. Delivery
          estimates are not guarantees.
        </p>
      </LegalSection>
      <LegalSection heading="5. Returns">
        <p>
          Returns and cancellations are governed by the Refund &amp; Cancellation Policy. Cells that
          have been charged, welded or assembled into a pack cannot be returned.
        </p>
      </LegalSection>
      <LegalSection heading="6. Your account">
        <p>
          Keep your password confidential. You are responsible for activity on your account. Tell us
          immediately if you believe it has been used without your permission.
        </p>
      </LegalSection>
      <LegalSection heading="7. Governing law">
        <p>
          These terms are governed by the laws of India, and disputes are subject to the exclusive
          jurisdiction of the courts at our registered place of business.
        </p>
      </LegalSection>
      <LegalSection heading="8. Changes">
        <p>
          We may update these terms. The version published at the time you place an order is the one
          that applies to it.
        </p>
      </LegalSection>
    </LegalPage>
  ),
})
