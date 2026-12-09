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
    'Free calculators for what business funding really costs and whether it pays for itself: ROI by product, factor rate to APR, loan cost and offer comparison.',
  alternates: { canonical: 'https://servefunding.com/calculators' },
  openGraph: {
    title: 'Business Funding Cost Calculators',
    description:
      'Plain-English calculators for the real cost of business funding and whether it pays for itself, product by product.',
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

const GROUPS = [
  { id: 'roi', title: 'ROI calculators', blurb: 'Will the money pay for itself? One for each kind of funding.' },
  { id: 'cost', title: 'Cost calculators', blurb: 'What does the money cost? Rates, totals and side-by-side offers.' },
] as const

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
            <Heading size="h1" className="mb-2 text-[#323b1e]">
              Serve Funding Calculators
            </Heading>
            <p className="mb-3 text-lg font-semibold text-gray-600">What does money really cost?</p>
            <p className="text-sm leading-relaxed text-gray-700">
              {mortgageSentence()} These calculators do the same for business funding.
            </p>
          </FadeIn>
        </Container>
      </Section>

      <Section className="py-12 bg-white">
        <Container>
          <div className="mx-auto max-w-4xl space-y-12">
            {GROUPS.map(group => (
              <div key={group.id}>
                <Heading size="h2" className="mb-1 text-olive-900">
                  {group.title}
                </Heading>
                <p className="mb-5 text-sm text-gray-700">{group.blurb}</p>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {calculators
                    .filter(c => c.group === group.id)
                    .map(c => (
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
              </div>
            ))}
          </div>
        </Container>
      </Section>
    </>
  )
}
