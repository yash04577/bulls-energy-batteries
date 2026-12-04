import { Link, createFileRoute } from '@tanstack/react-router'
import { LegalPage, LegalSection } from '@/components/LegalPage'
import {
  BRAND_NAME,
  ENTITY_TYPE,
  GRIEVANCE_OFFICER,
  LEGAL_NAME,
  PLACE_OF_BUSINESS,
  SUPPORT_EMAIL,
  SUPPORT_EMAIL_HREF,
} from '@/lib/business'
import { canonical, seo } from '@/lib/seo'

export const Route = createFileRoute('/(consumer)/terms/')({
  head: () => ({
    meta: seo({
      title: 'Terms & Conditions',
      description: `The terms that apply when you buy lithium cells, packs and chargers from ${BRAND_NAME}.`,
      path: '/terms',
    }),
    links: canonical('/terms'),
  }),
  component: () => (
    <LegalPage
      title="Terms & Conditions"
      intro={
        <p>
          These terms govern your use of this website and every order you place on it. Please read
          them before buying. By placing an order you confirm that you accept them.
        </p>
      }
    >
      <LegalSection heading="1. Who you are dealing with">
        <p>
          This website is operated by {LEGAL_NAME} (&ldquo;{BRAND_NAME}&rdquo;, &ldquo;we&rdquo;,
          &ldquo;us&rdquo;), a {ENTITY_TYPE} with its principal place of business at{' '}
          {PLACE_OF_BUSINESS}. Our full address, phone numbers and email are on the{' '}
          <Link to="/contact" className="text-primary font-medium hover:underline">
            contact page
          </Link>
          .
        </p>
        <p>
          We sell lithium cells, battery packs, chargers, BMS boards and pack-building components to
          customers in India, both from our shop and through this website.
        </p>
      </LegalSection>

      <LegalSection heading="2. Who may order">
        <p>
          You must be at least 18 years old and able to enter into a contract under Indian law. We
          deliver only within India.
        </p>
      </LegalSection>

      <LegalSection heading="3. Your account">
        <p>
          Creating an account requires a working email address, which we verify with a one-time code
          before the account is created. Keep your password confidential. You are responsible for
          activity on your account. Tell us immediately if you believe it has been used without your
          permission.
        </p>
        <p>
          We may suspend or close an account that is used for fraud, for repeated chargebacks, or in
          breach of these terms.
        </p>
      </LegalSection>

      <LegalSection heading="4. Products and availability">
        <p>
          We describe each product as accurately as we can, including capacity, voltage, chemistry
          and discharge rating as published by the manufacturer. Photographs are indicative; wrap
          colours, print and minor revisions change between production batches.
        </p>
        <p>
          Cell capacity and internal resistance vary within a manufacturer&rsquo;s own tolerance.
          Figures we quote are the manufacturer&rsquo;s rated values, not a guarantee of the reading
          you will measure on any individual cell.
        </p>
        <p>
          Availability shown on the site reflects our shop stock and can change between your visit
          and your order. If an item turns out to be unavailable after you have paid, we will tell
          you and refund that item in full.
        </p>
      </LegalSection>

      <LegalSection heading="5. Prices and taxes">
        <p>
          All prices are in Indian Rupees (INR) and are inclusive of applicable taxes. Prices are
          whole rupees. We do not add delivery charges, handling fees, convenience fees or any
          payment surcharge: the total shown before you pay is the total you pay.
        </p>
        <p>
          The price that applies to your order is the one we calculate on our server when the order
          is created, from the product prices stored in our database. A price shown in a cached
          page, a screenshot, a shared link or a third-party listing does not override it.
        </p>
        <p>
          Prices change with the market for cells and we may revise them at any time without notice.
          A change never affects an order already placed and paid for.
        </p>
      </LegalSection>

      <LegalSection heading="6. How an order is formed">
        <p>
          Placing items in your cart and submitting the checkout form is an offer to buy. Our
          acceptance happens when we confirm your order after payment is received. Until then no
          contract exists between us.
        </p>
        <p>
          We may decline or cancel an order, before or after payment, if an item was mispriced or
          listed in error, if it is unavailable, if we cannot deliver to your address, if we suspect
          fraud, or if the quantity ordered is not consistent with ordinary use. Where we cancel an
          order you have paid for, we refund the full amount. We are not liable to you beyond that
          refund.
        </p>
      </LegalSection>

      <LegalSection heading="7. Payment">
        <p>
          Payments are processed by Razorpay, a payment aggregator authorised by the Reserve Bank of
          India. You can pay by UPI, debit card, credit card, net banking or the wallets Razorpay
          supports. We accept payment in INR only.
        </p>
        <p>
          We never see or store your card number, UPI PIN, CVV, OTP or bank credentials. Those are
          handled entirely within Razorpay&rsquo;s systems. Your use of Razorpay is also subject to
          Razorpay&rsquo;s own terms and privacy policy.
        </p>
        <p>
          If a payment fails or is declined, no order is confirmed. Where an amount is debited but
          the payment does not reach us, your bank or payment provider normally reverses it within
          five to seven working days. If it has not, write to{' '}
          <a href={SUPPORT_EMAIL_HREF} className="text-primary font-medium hover:underline">
            {SUPPORT_EMAIL}
          </a>{' '}
          with the date, amount and reference number and we will trace it with Razorpay.
        </p>
        <p>
          We do not accept cash on delivery, advance transfers to a personal account, or payment
          through any channel other than the checkout on this website. Nobody at {BRAND_NAME} will
          ever ask you for an OTP, a PIN, a card number or a screen-sharing session.
        </p>
      </LegalSection>

      <LegalSection heading="8. Delivery">
        <p>
          Delivery is arranged after checkout and is described in the{' '}
          <Link to="/shipping-policy" className="text-primary font-medium hover:underline">
            Shipping Policy
          </Link>
          . Dispatch and delivery times stated there are good-faith estimates based on our usual
          couriers, not guarantees, and we are not liable for delays caused by the courier, weather,
          strikes, or any other cause outside our control.
        </p>
        <p>
          Risk in the goods passes to you on delivery to the address you gave us. Please check the
          address before paying.
        </p>
      </LegalSection>

      <LegalSection heading="9. Cancellations, returns and refunds">
        <p>
          These are governed by the{' '}
          <Link to="/refund-policy" className="text-primary font-medium hover:underline">
            Refund &amp; Cancellation Policy
          </Link>
          , which forms part of these terms. In summary: you may cancel before dispatch; unused
          goods in sealed original packaging may be returned within 7 days of delivery; and for
          safety reasons cells that have been charged, welded, soldered or assembled into a pack
          cannot be returned.
        </p>
      </LegalSection>

      <LegalSection heading="10. Safety and intended use">
        <p>
          Lithium cells and battery packs store a large amount of energy in a small space. They are
          sold as components, for assembly and use by people competent to handle them, and not as
          toys or as consumer-ready products.
        </p>
        <p>You agree that you will not:</p>
        <ul className="ml-5 flex list-disc flex-col gap-1.5">
          <li>short, crush, drop, puncture, drill, open or incinerate a cell;</li>
          <li>charge above the rated voltage or discharge below the rated cut-off;</li>
          <li>
            use a charger intended for a different chemistry, since a Li-ion charger will overcharge
            a LiFePO4 pack, and a mismatched voltage will damage either;
          </li>
          <li>
            build a multi-cell pack without a suitable BMS, or mix cells of different brands, ages,
            capacities or states of charge in one pack;
          </li>
          <li>
            charge or store cells unattended, near anything flammable, or outside 0–45&nbsp;°C;
          </li>
          <li>
            continue to use a cell that is swollen, leaking, dented, hot or physically damaged.
          </li>
        </ul>
        <p>
          You are solely responsible for the design, assembly, protection, installation and use of
          any pack you build, and for its compliance with any law or regulation that applies to the
          vehicle or equipment you fit it to. If you are unsure which cell, charger or BMS suits
          your build, ask us before ordering. We are glad to advise, but advice given informally is
          a suggestion, not a design certification, and the final responsibility remains yours.
        </p>
      </LegalSection>

      <LegalSection heading="11. Warranty">
        <p>
          Goods are covered against manufacturing defects apparent on arrival, reported within 48
          hours of delivery as set out in the Refund &amp; Cancellation Policy. Where a manufacturer
          offers its own warranty on a charger, BMS or branded pack, we will pass your claim on to
          them and help you pursue it.
        </p>
        <p>
          Beyond that, and except for rights you have under Indian consumer law that cannot be
          excluded, goods are supplied as they are. Batteries are consumables: capacity falls with
          age, cycle count, temperature and how they are charged, and that is not a defect. Nothing
          is covered where the damage follows misuse, an unsuitable charger or BMS, water ingress,
          over-discharge, unauthorised repair, or assembly into a pack.
        </p>
      </LegalSection>

      <LegalSection heading="12. Limitation of liability">
        <p>
          To the extent permitted by law, our total liability arising out of any order is limited to
          the amount you paid for that order. We are not liable for indirect or consequential loss,
          including loss of profit, loss of use, damage to the vehicle or equipment a pack is fitted
          to, or any loss arising from a pack you assembled.
        </p>
        <p>
          Nothing in these terms limits liability for death or personal injury caused by our
          negligence, or for fraud, or for anything else that cannot lawfully be limited.
        </p>
      </LegalSection>

      <LegalSection heading="13. Acceptable use of the site">
        <p>
          Do not attempt to break into, overload, scrape at scale, or interfere with this website or
          the accounts of other users, and do not use it to place fraudulent orders. The name,
          content, photographs and layout of this site belong to us or to our suppliers and may not
          be copied for commercial use without our permission.
        </p>
      </LegalSection>

      <LegalSection heading="14. Grievance redressal">
        <p>
          If something has gone wrong, write to our {GRIEVANCE_OFFICER.designation} at{' '}
          <a
            href={`mailto:${GRIEVANCE_OFFICER.email}`}
            className="text-primary font-medium hover:underline"
          >
            {GRIEVANCE_OFFICER.email}
          </a>{' '}
          or call {GRIEVANCE_OFFICER.phone.display}. We acknowledge complaints within 48 hours and
          aim to resolve them within one month. Full details are on the{' '}
          <Link to="/contact" className="text-primary font-medium hover:underline">
            contact page
          </Link>
          .
        </p>
      </LegalSection>

      <LegalSection heading="15. Changes to these terms">
        <p>
          We may update these terms. The version published on this page when you place an order is
          the one that governs that order, so the date at the top matters. Continuing to use the
          site after a change means you accept the updated terms.
        </p>
      </LegalSection>

      <LegalSection heading="16. Governing law and jurisdiction">
        <p>
          These terms are governed by the laws of India. Any dispute is subject to the exclusive
          jurisdiction of the courts at Rudrapur, Udham Singh Nagar, Uttarakhand.
        </p>
      </LegalSection>
    </LegalPage>
  ),
})
