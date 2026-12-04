import { Link, createFileRoute } from '@tanstack/react-router'
import { LegalPage, LegalSection } from '@/components/LegalPage'
import {
  BRAND_NAME,
  GRIEVANCE_OFFICER,
  LEGAL_NAME,
  PLACE_OF_BUSINESS,
  SUPPORT_EMAIL,
  SUPPORT_EMAIL_HREF,
} from '@/lib/business'
import { canonical, seo } from '@/lib/seo'

export const Route = createFileRoute('/(consumer)/privacy/')({
  head: () => ({
    meta: seo({
      title: 'Privacy Policy',
      description: `What personal data ${BRAND_NAME} collects, why we collect it, who we share it with and how long we keep it.`,
      path: '/privacy',
    }),
    links: canonical('/privacy'),
  }),
  component: () => (
    <LegalPage
      title="Privacy Policy"
      intro={
        <p>
          {LEGAL_NAME}, of {PLACE_OF_BUSINESS}, runs this website. This policy explains what
          personal data we collect, why, who we share it with, and what you can ask us to do with
          it. We collect as little as we can: we are a battery shop, not an advertising business.
        </p>
      }
    >
      <LegalSection heading="What we collect">
        <p>
          <strong>When you create an account:</strong> your name, email address and, if you give
          one, your phone number. We email a one-time code to confirm the address works. Your
          password is never stored, only a bcrypt hash of it, from which the password cannot be
          recovered.
        </p>
        <p>
          <strong>When you order:</strong> the delivery address, the items, the amount, and the
          payment reference Razorpay returns to us. We keep a snapshot of each order so your history
          stays accurate even if a product is later renamed or repriced.
        </p>
        <p>
          <strong>When you contact us:</strong> the name, email address and message you send through
          the support form, so we can reply.
        </p>
        <p>
          <strong>Automatically:</strong> ordinary server logs (IP address, browser type, the pages
          requested and when), which we use to keep the site running, to rate-limit abuse and to
          investigate fraud.
        </p>
      </LegalSection>

      <LegalSection heading="What we never collect">
        <p>
          We do not see or store your card number, CVV, expiry date, UPI PIN, OTP, net-banking
          password or any other payment credential. Those go straight to Razorpay and never touch
          our servers. We receive only the payment identifier, the amount and whether the payment
          succeeded.
        </p>
        <p>
          Nobody from {BRAND_NAME} will ever ask you for an OTP, a PIN or a card number, by phone,
          email or message. If someone does, it is not us.
        </p>
      </LegalSection>

      <LegalSection heading="Why we use it">
        <p>
          To create and secure your account, process and deliver your orders, take payment, reply to
          your messages, prevent fraud and abuse, and keep the records that tax and accounting law
          requires us to keep. That is all. We use it for nothing else.
        </p>
        <p>
          We do not send marketing email unless you have asked for it, and we do not sell, rent or
          trade your personal data to anyone, ever.
        </p>
      </LegalSection>

      <LegalSection heading="Who we share it with">
        <p>Only the service providers we need to run the shop, and only what each one needs:</p>
        <ul className="ml-5 flex list-disc flex-col gap-1.5">
          <li>
            <strong>Razorpay</strong>: to take payment. They receive the order amount and reference,
            and collect your payment details directly from you.
          </li>
          <li>
            <strong>Our courier</strong>: your name, delivery address and phone number, so the
            parcel reaches you.
          </li>
          <li>
            <strong>Resend</strong>: to deliver account and order emails to your address.
          </li>
          <li>
            <strong>Cloudinary</strong>: image hosting for product photographs. No customer data.
          </li>
          <li>
            <strong>MongoDB Atlas, Render and Cloudflare</strong>: the database and hosting this
            site runs on.
          </li>
        </ul>
        <p>
          We may also disclose data where the law, a court or a regulator requires it, or to
          establish or defend a legal claim.
        </p>
      </LegalSection>

      <LegalSection heading="Cookies and local storage">
        <p>
          We do not use advertising or tracking cookies, and there is no third-party analytics on
          this site. Your browser&rsquo;s local storage holds two things: your login token, so you
          stay signed in, and your cart, so it survives a page reload. Both stay on your own device.
          Clearing your browser data signs you out and empties your cart.
        </p>
      </LegalSection>

      <LegalSection heading="How long we keep it">
        <p>
          Order and payment records are kept for at least eight years, because tax and accounting
          law requires it. Support messages are kept for two years. Server logs are kept for ninety
          days. Account details are kept until you ask us to close your account, after which we
          delete the account and keep only what the law obliges us to retain against your past
          orders.
        </p>
        <p>
          An unverified signup that is never confirmed is deleted automatically about an hour after
          its code expires, and no account is ever created from it.
        </p>
      </LegalSection>

      <LegalSection heading="Your rights">
        <p>
          You can view and correct your name, phone number and addresses yourself on your{' '}
          <Link to="/profile" className="text-primary font-medium hover:underline">
            profile page
          </Link>
          , and see every order you have placed under{' '}
          <Link to="/orders" className="text-primary font-medium hover:underline">
            my orders
          </Link>
          . Write to{' '}
          <a href={SUPPORT_EMAIL_HREF} className="text-primary font-medium hover:underline">
            {SUPPORT_EMAIL}
          </a>{' '}
          to ask for a copy of your data, to have something corrected, or to close your account. We
          reply within thirty days, and we may ask you to confirm your identity first so that
          somebody else cannot make the request on your behalf.
        </p>
      </LegalSection>

      <LegalSection heading="How we protect it">
        <p>
          Traffic to this site is encrypted with HTTPS. Passwords are stored only as salted bcrypt
          hashes. Password-reset links are single-use and expire in thirty minutes. Access to the
          admin area is restricted to our own staff accounts. No system is perfectly secure, but we
          keep what we hold to the minimum so that there is little to lose.
        </p>
      </LegalSection>

      <LegalSection heading="Children">
        <p>
          This site is not intended for anyone under 18, and we do not knowingly collect data from
          children. If you believe a child has created an account, tell us and we will remove it.
        </p>
      </LegalSection>

      <LegalSection heading="Where data is held">
        <p>
          Our database and servers are hosted with providers who may store or process data outside
          India. We use only established providers who contractually commit to protecting it.
        </p>
      </LegalSection>

      <LegalSection heading="Questions and complaints">
        <p>
          Our {GRIEVANCE_OFFICER.designation} handles privacy questions and complaints:{' '}
          <a
            href={`mailto:${GRIEVANCE_OFFICER.email}`}
            className="text-primary font-medium hover:underline"
          >
            {GRIEVANCE_OFFICER.email}
          </a>
          , or {GRIEVANCE_OFFICER.phone.display}. We acknowledge within 48 hours and aim to resolve
          within one month. Our postal address is on the{' '}
          <Link to="/contact" className="text-primary font-medium hover:underline">
            contact page
          </Link>
          .
        </p>
      </LegalSection>

      <LegalSection heading="Changes">
        <p>
          If we change this policy we update the date at the top of the page. Material changes will
          be announced on the site.
        </p>
      </LegalSection>
    </LegalPage>
  ),
})
