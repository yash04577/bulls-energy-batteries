import { useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, Mail, MailCheck, Phone } from 'lucide-react'
import { supportMessageRequestSchema, type SupportMessageRequest } from '@store/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { FormError, FormField, FormSuccess } from '@/components/FormField'
import { useAuth } from '@/hooks/use-auth'
import { supportService } from '@/services'
import { errorMessage } from '@/lib/api-error'
import { BUSINESS_HOURS, PHONES, SUPPORT_EMAIL, SUPPORT_EMAIL_HREF } from '@/lib/business'
import { canonical, seo } from '@/lib/seo'

export const Route = createFileRoute('/(consumer)/support/')({
  head: () => ({
    meta: seo({
      title: 'Support',
      description:
        'Questions about cells, packs, chargers or an order? Send us a message or read the FAQ.',
      path: '/support',
    }),
    links: canonical('/support'),
  }),
  component: SupportPage,
})

const FAQS = [
  {
    q: 'Are your cells genuine?',
    a: 'Yes. Cells are sourced from authorised distributors and arrive with matching date codes. We do not sell re-wrapped or recovered cells. If a batch ever looks wrong to you, send us the code printed on the wrap and we will trace it.',
  },
  {
    q: 'Can you capacity-match cells for a pack build?',
    a: 'For orders of 20 cells or more we can test and group cells by measured capacity before dispatch. Mention it in a message after ordering and allow two extra working days.',
  },
  {
    q: 'How are lithium cells shipped?',
    a: 'Cells ship by surface transport in accordance with Indian regulations for lithium batteries. They travel at a partial state of charge, which is normal and safe. Charge them fully before first use. Air shipping is not available for cells.',
  },
  {
    q: 'How long does delivery take?',
    a: 'Orders are dispatched within two working days. Delivery is arranged after checkout and typically takes three to seven working days depending on your location. We will contact you with tracking details.',
  },
  {
    q: 'Which charger do I need for my pack?',
    a: 'Match the charger to your pack voltage and chemistry: a 13S Li-ion pack needs a 54.6V charger, a 10S pack needs 42V, and a 4S LiFePO4 bank needs 14.6V. Using a Li-ion charger on LiFePO4 will overcharge it. Ask us if you are unsure.',
  },
  {
    q: 'How can I pay, and is it safe?',
    a: 'UPI, debit card, credit card, net banking or wallet, all through Razorpay. We never see or store your card number, UPI PIN, CVV or OTP; those stay inside Razorpay. Nobody from Bulls Energy will ever phone you for an OTP or a PIN. We do not take cash on delivery or transfers to a personal account.',
  },
  {
    q: 'Money left my account but there is no order. What now?',
    a: 'The payment did not reach us, so no order was created and your bank reverses the amount automatically, normally within 5 to 7 working days. You do not need to do anything. If it has not come back by then, send us the date, amount and bank reference and we will trace it with Razorpay.',
  },
  {
    q: 'How long does a refund take?',
    a: 'We initiate approved refunds within 1 to 3 working days, and Razorpay credits the original payment method within a further 5 to 7 working days depending on your bank. You get an email with a refund reference when we start it. The Refund & Cancellation Policy has the timeline for each case.',
  },
  {
    q: 'Do you charge for delivery?',
    a: 'No. There is no delivery charge, handling fee or payment surcharge. The total you see at checkout is the sum of your items and is exactly what you pay.',
  },
  {
    q: 'What is your returns policy?',
    a: 'Unused items in original packaging can be returned within 7 days of delivery. Cells that have been charged, welded or fitted into a pack cannot be returned for safety reasons. See the Refund & Cancellation Policy for the full terms.',
  },
] as const

function SupportPage() {
  const { user } = useAuth()
  const [sent, setSent] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<SupportMessageRequest>({
    resolver: zodResolver(supportMessageRequestSchema),
    // Prefill for signed-in users; the route works signed out too.
    defaultValues: { name: user?.name ?? '', email: user?.email ?? '' },
    mode: 'onTouched',
  })

  async function onSubmit(values: SupportMessageRequest) {
    setFormError(null)
    try {
      const result = await supportService.sendMessage(values)
      setSuccess(result.message)
      setSent(true)
      reset({ name: values.name, email: values.email, subject: '', message: '' })
    } catch (caught) {
      setFormError(errorMessage(caught))
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Support</h1>
        <p className="text-muted-foreground mt-2 max-w-prose text-sm">
          Questions about a product, a build or an order? Send us a message and we will usually
          reply within one working day. Our contact details are on the{' '}
          <Link to="/contact" className="text-primary hover:underline">
            contact page
          </Link>
          .
        </p>
      </header>

      <div className="mt-6 flex flex-wrap gap-3">
        {PHONES.map((phone) => (
          <a
            key={phone.href}
            href={phone.href}
            className="hover:border-primary hover:bg-muted/40 inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors"
          >
            <Phone className="text-primary size-4 shrink-0" />
            {phone.display}
          </a>
        ))}
        <a
          href={SUPPORT_EMAIL_HREF}
          className="hover:border-primary hover:bg-muted/40 inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors"
        >
          <Mail className="text-primary size-4 shrink-0" />
          <span className="break-all">{SUPPORT_EMAIL}</span>
        </a>
        <span className="text-muted-foreground inline-flex items-center px-1 py-2 text-sm">
          {BUSINESS_HOURS}
        </span>
      </div>

      <div className="mt-10 grid gap-12 lg:grid-cols-2 lg:gap-16">
        <section aria-labelledby="contact-heading">
          <h2 id="contact-heading" className="text-lg font-medium">
            Send a message
          </h2>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 flex flex-col gap-4">
            <FormError>{formError}</FormError>
            {sent ? (
              <FormSuccess>
                <span className="flex items-center gap-2">
                  <MailCheck className="size-4 shrink-0" />
                  {success}
                </span>
              </FormSuccess>
            ) : null}

            <FormField label="Name" name="name" error={errors.name?.message}>
              <Input id="name" autoComplete="name" {...register('name')} />
            </FormField>

            <FormField label="Email" name="email" error={errors.email?.message}>
              <Input id="email" type="email" autoComplete="email" {...register('email')} />
            </FormField>

            <FormField label="Subject" name="subject" error={errors.subject?.message}>
              <Input id="subject" {...register('subject')} />
            </FormField>

            <FormField
              label="Message"
              name="message"
              error={errors.message?.message}
              hint="Include your order number if it is about an order."
            >
              <Textarea id="message" rows={6} {...register('message')} />
            </FormField>

            <div>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
                Send message
              </Button>
            </div>
          </form>
        </section>

        <section aria-labelledby="faq-heading">
          <h2 id="faq-heading" className="text-lg font-medium">
            Frequently asked
          </h2>

          <Accordion type="single" collapsible className="mt-5 w-full">
            {FAQS.map((faq, index) => (
              <AccordionItem key={faq.q} value={`faq-${index}`}>
                <AccordionTrigger className="text-left text-sm">{faq.q}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground text-sm leading-relaxed">
                  {faq.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      </div>
    </div>
  )
}
