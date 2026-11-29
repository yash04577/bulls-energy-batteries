import { createFileRoute } from '@tanstack/react-router'
import { LegalPage, LegalSection } from '@/components/LegalPage'
import { canonical, seo } from '@/lib/seo'

export const Route = createFileRoute('/(consumer)/refund-policy/')({
  head: () => ({
    meta: seo({
      title: 'Refund & Cancellation Policy',
      description: 'How cancellations, returns and refunds work at Bulls Energy.',
      path: '/refund-policy',
    }),
    links: canonical('/refund-policy'),
  }),
  component: () => (
    <LegalPage title="Refund & Cancellation Policy">
      <LegalSection heading="Cancelling an order">
        <p>
          You can ask us to cancel an order at any time before it is dispatched — contact us with
          your order number. Once dispatched, it falls under returns below.
        </p>
      </LegalSection>
      <LegalSection heading="Returns">
        <p>
          Unused items in their original, unopened packaging can be returned within 7 days of
          delivery. Contact us first so we can confirm the return address.
        </p>
        <p>
          <strong>For safety reasons we cannot accept</strong> cells that have been charged,
          spot-welded, soldered or assembled into a pack; items with damaged or removed wraps; or
          custom-built packs made to your specification.
        </p>
      </LegalSection>
      <LegalSection heading="Damaged or incorrect items">
        <p>
          If something arrives damaged, faulty or not as ordered, tell us within 48 hours of
          delivery with photographs. We will arrange a replacement or a full refund including
          delivery charges, at no cost to you.
        </p>
      </LegalSection>
      <LegalSection heading="How refunds are made">
        <p>
          Approved refunds are issued to the original payment method through Razorpay. Once we
          process it, the amount usually reaches your account within 5–7 working days, depending on
          your bank. We do not refund to a different account.
        </p>
      </LegalSection>
      <LegalSection heading="Return shipping">
        <p>
          For a change of mind, return shipping is paid by you. For a damaged, faulty or incorrect
          item, we cover it.
        </p>
      </LegalSection>
    </LegalPage>
  ),
})
