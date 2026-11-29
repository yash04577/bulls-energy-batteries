import { createFileRoute } from '@tanstack/react-router'
import { LegalPage, LegalSection } from '@/components/LegalPage'
import { canonical, seo } from '@/lib/seo'

export const Route = createFileRoute('/(consumer)/privacy/')({
  head: () => ({
    meta: seo({
      title: 'Privacy Policy',
      description: 'What personal data Bulls Energy collects and why.',
      path: '/privacy',
    }),
    links: canonical('/privacy'),
  }),
  component: () => (
    <LegalPage title="Privacy Policy">
      <LegalSection heading="What we collect">
        <p>
          Your name, email address, phone number and delivery addresses, so we can process and
          deliver your orders. We also keep a record of your orders, and basic technical data such
          as IP address for security and fraud prevention.
        </p>
      </LegalSection>
      <LegalSection heading="What we do not collect">
        <p>
          We never see or store your card, UPI or bank details. Payments are handled entirely by
          Razorpay; we receive only a payment reference and whether the payment succeeded.
        </p>
      </LegalSection>
      <LegalSection heading="How we use it">
        <p>
          To process orders, arrange delivery, respond to support messages, and meet our legal and
          tax obligations. We do not sell your data, and we do not send marketing email unless you
          ask us to.
        </p>
      </LegalSection>
      <LegalSection heading="Who we share it with">
        <p>
          Only the service providers needed to run the store: our payment provider (Razorpay), our
          delivery partners, our email provider and our hosting and database providers. Each
          receives only what it needs.
        </p>
      </LegalSection>
      <LegalSection heading="How long we keep it">
        <p>
          Order records are retained as long as required for tax and accounting purposes. Account
          details are kept until you ask us to delete your account.
        </p>
      </LegalSection>
      <LegalSection heading="Your rights">
        <p>
          You can view and correct your details from your profile page, and can ask us to delete
          your account by contacting us. Some records must be kept where the law requires it.
        </p>
      </LegalSection>
      <LegalSection heading="Security">
        <p>
          Passwords are stored only as salted hashes, never in readable form. Traffic to this site
          is encrypted in transit.
        </p>
      </LegalSection>
    </LegalPage>
  ),
})
