import type { Metadata } from 'next'
import Link from 'next/link'
import { Section, Container, Heading, Text, FadeIn } from '@/components/ui'
import { Breadcrumb } from '@/components/breadcrumb'
import { SchemaRenderer } from '@/components/SchemaRenderer'
import { getWebPageSchema, getFAQPageSchema } from '@/lib/schema-generators'
import { routeLastModified } from '@/data/last-updated.generated'
import { CTA } from '@/components/cta'

export const metadata: Metadata = {
  title: 'How Serve Funding Gets Paid | Serve Funding',
  description:
    'Who pays Serve Funding, when, and how we handle the conflict of interest every business funding broker has. Plain answers before you sign anything.',
  alternates: { canonical: 'https://servefunding.com/how-we-get-paid' },
  openGraph: {
    title: 'How Serve Funding Gets Paid',
    description:
      'Who pays Serve Funding, when, and how we handle the conflict of interest every business funding broker has.',
    url: 'https://servefunding.com/how-we-get-paid',
    siteName: 'Serve Funding',
    type: 'article',
  },
}

const ANSWER =
  'Serve Funding is paid when your financing closes. Before we approach any lender, you sign an engagement agreement that states our fee in writing. On some deals the lender also pays us a referral commission, and we tell you when that applies. Ask any broker the same three questions: who pays you, how much, and when.'

const SECTIONS = [
  {
    q: 'Who pays Serve Funding?',
    a: [
      'There are two possible sources, and which applies depends on the product and the lender.',
      'You pay a success fee. It is set out in the engagement agreement you sign before any lender sees your file.',
      'The lender may also pay a referral commission out of its own revenue when your deal funds. Where that applies to your deal, we tell you.',
      'On facilities that keep running, such as invoice factoring, the lender can pay us a share of its fees over time while the facility stays open.',
    ],
  },
  {
    q: 'When do I pay?',
    a: [
      'The success fee is due when your financing closes. Your engagement agreement sets out the fee and when each part is due, and you see it before you commit to anything.',
      'If an introduction does not turn into funded financing, the agreement is what says what, if anything, is owed. Read it first and ask us to explain any line.',
    ],
  },
  {
    q: 'Why don’t you list your fee on the website?',
    a: [
      'Our fee depends on the product, the size of the deal and how much work it takes, so we agree it deal by deal and put it in writing. A single number on a web page would be wrong for most deals.',
      'What we do publish is the structure above, so you know what to ask for from us and from anyone else.',
    ],
  },
  {
    q: 'Does the way you are paid create a conflict of interest?',
    a: [
      'It can. In this market a broker can be paid more when a lender’s product costs more, and that pull exists for every broker who is paid by lenders, including us.',
      'The safeguard is that you can check the numbers yourself. Compare every offer by its total cost and its yearly rate, not only the headline, and ask us what we are paid on each one.',
    ],
  },
  {
    q: 'What about SBA loans?',
    a: [
      'The SBA does not allow a broker to charge a success fee on the borrower side and collect lender compensation on the same deal. Serve refers SBA deals to a former SBA banker who runs an SBA-only practice and stays close to make sure the client is served well.',
    ],
  },
  {
    q: 'How can I check what any broker is paid?',
    a: [
      'Ask three questions: who pays you, how much, and when. A good broker answers in writing before you sign.',
      'Be wary of anyone who asks for a large payment up front to arrange a loan, pushes you to sign the same day, or will not show you the total cost of an offer next to the rate.',
    ],
  },
]

const faqSchema = getFAQPageSchema(
  SECTIONS.map(s => ({ question: s.q, answer: s.a.join(' ') })),
)

export default function HowWeGetPaidPage() {
  return (
    <>
      <SchemaRenderer
        schema={getWebPageSchema({
          url: 'https://servefunding.com/how-we-get-paid',
          name: 'How Serve Funding Gets Paid',
          dateModified: routeLastModified('/how-we-get-paid').toISOString().slice(0, 10),
        })}
      />
      <SchemaRenderer schema={faqSchema} />

      <Breadcrumb items={[{ label: 'How We Get Paid' }]} />

      <Section className="pt-32 pb-12 bg-gradient-to-b from-gray-50 to-white">
        <Container>
          <FadeIn className="max-w-3xl mx-auto">
            <Heading size="h1" className="mb-6 text-olive-900">
              How does Serve Funding get paid?
            </Heading>
            <Text size="2xl" className="text-gray-700">
              {ANSWER}
            </Text>
          </FadeIn>
        </Container>
      </Section>

      <Section className="py-12 bg-white">
        <Container>
          <div className="max-w-3xl mx-auto">
            {SECTIONS.map((s, i) => (
              <section key={s.q} className={i === 0 ? 'pb-8' : 'border-t border-gray-200 py-8'}>
                <Heading size="h2" className="mb-4 text-olive-900 faq-question">
                  {s.q}
                </Heading>
                <div className="space-y-3 faq-answer">
                  {s.a.map(p => (
                    <Text key={p} className="text-gray-700">
                      {p}
                    </Text>
                  ))}
                </div>
              </section>
            ))}
            <Text className="border-t border-gray-200 pt-8 text-gray-600">
              More on how we work is on our{' '}
              <Link href="/about-us" className="text-olive-900 underline">
                About page
              </Link>{' '}
              and in the{' '}
              <Link href="/faq" className="text-olive-900 underline">
                FAQ
              </Link>
              .
            </Text>
          </div>
        </Container>
      </Section>

      <CTA
        title="Want to see the numbers before you decide?"
        text="Tell us about your deal and we will show you the options and what each one costs."
        buttonText="Talk to a human"
        href="/discover?source=how-we-get-paid"
        useBG
      />
    </>
  )
}
