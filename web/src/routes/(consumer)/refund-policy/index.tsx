import { Link, createFileRoute } from '@tanstack/react-router'
import { LegalPage, LegalSection } from '@/components/LegalPage'
import { BRAND_NAME, PRIMARY_PHONE, SUPPORT_EMAIL, SUPPORT_EMAIL_HREF } from '@/lib/business'
import { canonical, seo } from '@/lib/seo'

/**
 * Timelines here are deliberately specific. Razorpay's activation review
 * rejects refund policies that say only "refunds will be processed in due
 * course". Every stage needs a number, and the numbers must be ones the shop
 * can actually meet.
 */
export const Route = createFileRoute('/(consumer)/refund-policy/')({
  head: () => ({
    meta: seo({
      title: 'Refund & Cancellation Policy',
      description: `How cancellations, returns and refunds work at ${BRAND_NAME}, with the timeline for each step.`,
      path: '/refund-policy',
    }),
    links: canonical('/refund-policy'),
  }),
  component: () => (
    <LegalPage
      title="Refund & Cancellation Policy"
      intro={
        <p>
          We want you to end up with the right cells for your build. This page sets out when you can
          cancel, what can be returned, and exactly how long a refund takes. To start any of it,
          write to{' '}
          <a href={SUPPORT_EMAIL_HREF} className="text-primary font-medium hover:underline">
            {SUPPORT_EMAIL}
          </a>{' '}
          or call {PRIMARY_PHONE.display} with your order number.
        </p>
      }
    >
      <LegalSection heading="Cancelling before dispatch">
        <p>
          You can cancel an order at any time before it is dispatched, for any reason and at no
          cost. Contact us with your order number. We confirm the cancellation the same working day
          and start the refund within <strong>1 working day</strong>.
        </p>
        <p>
          Once an order has been handed to the courier it can no longer be cancelled, and the
          returns section below applies instead.
        </p>
      </LegalSection>

      <LegalSection heading="Returning an item you changed your mind about">
        <p>
          Unused items in their original, unopened manufacturer packaging can be returned within{' '}
          <strong>7 days of delivery</strong>. Contact us first so we can confirm the return
          address: goods sent back without telling us cannot be traced to your order.
        </p>
        <p>
          Send the item back within <strong>7 days</strong> of our confirming the return. We check
          it on arrival, usually the same working day, and start the refund within{' '}
          <strong>3 working days</strong> of receiving it.
        </p>
        <p>
          Return postage for a change of mind is paid by you. Please pack cells so they cannot move
          or short against each other. A return that arrives damaged because of poor packing can
          only be refunded in part.
        </p>
      </LegalSection>

      <LegalSection heading="What we cannot take back">
        <p>
          <strong>For safety reasons, and because we cannot resell them, we cannot accept:</strong>
        </p>
        <ul className="ml-5 flex list-disc flex-col gap-1.5">
          <li>cells that have been charged, discharged or load-tested;</li>
          <li>cells that have been spot-welded, soldered, tabbed or fitted into a pack;</li>
          <li>cells with cut, torn, re-wrapped or removed sleeves, or with damaged insulators;</li>
          <li>packs built or configured to your specification;</li>
          <li>nickel strip, busbar or wire that has been cut to length;</li>
          <li>items damaged by misuse, over-discharge, water, or an unsuitable charger or BMS.</li>
        </ul>
        <p>
          None of this applies where the item was faulty or wrongly supplied; see the next section.
        </p>
      </LegalSection>

      <LegalSection heading="Damaged, faulty or wrong items">
        <p>
          Please open and check your parcel on arrival. If anything is damaged, dead on arrival, or
          not what you ordered, tell us within <strong>48 hours of delivery</strong> with
          photographs of the item and of the packaging it came in. Photographs matter: they are what
          lets us claim against the courier or the supplier.
        </p>
        <p>
          We respond within <strong>1 working day</strong> and arrange either a replacement or a
          full refund, whichever you prefer, including what you paid for delivery. The return
          collection is at our cost. If a cell is swollen, leaking, hot or physically damaged, do
          not charge it or put it in a pack. Photograph it, keep it somewhere cool away from
          anything flammable, and wait for us to tell you how to send it back.
        </p>
      </LegalSection>

      <LegalSection heading="Items that go missing in transit">
        <p>
          If tracking stops moving for more than 7 days, or the courier records a delivery you did
          not receive, tell us. We raise it with the courier, which usually takes{' '}
          <strong>7 to 10 working days</strong> to resolve. If the parcel cannot be found we send a
          replacement or refund you in full.
        </p>
      </LegalSection>

      <LegalSection heading="How and when the money reaches you">
        <p>
          Every approved refund goes back to the <strong>original payment method</strong> through
          Razorpay: the same card, UPI ID, bank account or wallet you paid from. We cannot refund to
          a different account, pay in cash, or issue a store credit instead, because the refund has
          to follow the payment back along the trail it came.
        </p>
        <p>The timeline, once a refund is approved:</p>
        <ul className="ml-5 flex list-disc flex-col gap-1.5">
          <li>
            <strong>We initiate it within 1 to 3 working days</strong>, depending on which section
            above applies.
          </li>
          <li>
            <strong>Razorpay then takes 5 to 7 working days</strong> to credit it, depending on your
            bank. UPI and wallet refunds usually land sooner; credit card refunds appear on the next
            statement cycle and can take longest.
          </li>
        </ul>
        <p>
          You will get an email when we initiate the refund, carrying a refund reference. If the
          amount has not reached you <strong>10 working days</strong> after that email, send us the
          reference and we will trace it with Razorpay.
        </p>
      </LegalSection>

      <LegalSection heading="Payments that failed or were debited twice">
        <p>
          If money left your account but the order was never confirmed, the payment did not reach us
          and your bank reverses it automatically, normally within{' '}
          <strong>5 to 7 working days</strong>. You do not need to do anything. If it has not come
          back after that, write to us with the date, the amount and the bank reference and we will
          trace it with Razorpay.
        </p>
        <p>
          A duplicate payment for the same order is refunded in full as soon as we spot it, or as
          soon as you tell us.
        </p>
      </LegalSection>

      <LegalSection heading="Orders we cancel">
        <p>
          If we cancel an order ourselves, because an item turned out to be unavailable, was
          mispriced, or we cannot deliver to your address, we tell you and refund the full amount,
          initiated within <strong>1 working day</strong> of the cancellation. See clause 6 of the{' '}
          <Link to="/terms" className="text-primary font-medium hover:underline">
            Terms &amp; Conditions
          </Link>
          .
        </p>
      </LegalSection>

      <LegalSection heading="If you are not satisfied">
        <p>
          Tell us before raising a chargeback. A chargeback takes months to settle, where we can
          usually fix the problem in a day. Our grievance officer&rsquo;s details are on the{' '}
          <Link to="/contact" className="text-primary font-medium hover:underline">
            contact page
          </Link>
          ; complaints are acknowledged within 48 hours and resolved within a month.
        </p>
      </LegalSection>
    </LegalPage>
  ),
})
