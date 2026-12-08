import type { Metadata } from 'next'
import Link from 'next/link'
import { Section, Container, Heading, Text, FadeIn } from '@/components/ui'
import { Breadcrumb } from '@/components/breadcrumb'
import { SchemaRenderer } from '@/components/SchemaRenderer'
import { getWebPageSchema } from '@/lib/schema-generators'
import { lastUpdated } from '@/data/last-updated.generated'
import { calculators } from '@/data/calculators'
import { mortgageSentence } from '@/lib/finance-math'

export const metadata: Metadata = {
  title: 'Business Funding Cost Calculators | Serve Funding',
  description:
    'Free calculators that show what business funding really costs and whether it pays for itself: factor rate to APR, loan cost, offer comparison and factoring.',
  alternates: { canonical: 'https://servefunding.com/calculators' },
  openGraph: {
    title: 'Business Funding Cost Calculators',
    description:
      'Plain-English calculators for the real cost of business funding: factor rates, loans, side-by-side offers and invoice factoring.',
    url: 'https://servefunding.com/calculators',
    siteName: 'Serve Funding',
    type: 'website',
    images: [
      {
        url: 'https://servefunding.com/Logo_Full-color_long_samecolor-1.webp',
        width: 1024,
        height: 728,
        alt: 'Business Funding Cost Calculators',
      },
    ],
  },
}

export default function CalculatorsIndexPage() {
  return (
    <>
      <SchemaRenderer
        schema={getWebPageSchema({
          url: 'https://servefunding.com/calculators',
          name: 'Business Funding Cost Calculators',
          dateModified: lastUpdated('src/data/calculators.ts'),
        })}
      />
      <Breadcrumb items={[{ label: 'Calculators' }]} />

      <Section className="pt-32 pb-12 bg-gradient-to-b from-gray-50 to-white">
        <Container>
          <FadeIn className="max-w-3xl mx-auto text-center">
            <Heading size="h1" className="mb-4 text-[#323b1e]">
              What does the money really cost?
            </Heading>
            <Text size="2xl" className="text-gray-700 mb-3">
              {mortgageSentence()} These calculators do the same for business funding.
            </Text>
            <Text className="text-gray-600">
              The point is a decision, not just a price: will the money earn more than it costs? These tools lay a funding offer out like a mortgage statement and set it against what you expect to make. They are for learning, and they do not quote any lender&apos;s or Serve Funding&apos;s pricing.
            </Text>
          </FadeIn>
        </Container>
      </Section>

      <Section className="py-12 bg-white">
        <Container>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-4xl mx-auto">
            {calculators.map(c => (
              <Link
                key={c.id}
                href={`/calculators/${c.id}`}
                className="relative z-10 block rounded-xl border border-gray-200 bg-white p-6 transition-colors hover:border-gold-500"
              >
                <Heading size="h4" className="mb-2 text-olive-900">
                  {c.name}
                </Heading>
                <Text size="sm" className="text-gray-700">
                  {c.blurb}
                </Text>
                <span className="mt-4 inline-block font-semibold text-sm text-olive-green">Open the calculator →</span>
              </Link>
            ))}
          </div>
        </Container>
      </Section>
    </>
  )
}
