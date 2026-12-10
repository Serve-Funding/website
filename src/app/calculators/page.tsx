import type { Metadata } from 'next'
import Link from 'next/link'
import { Section, Container, Heading, Text, FadeIn } from '@/components/ui'
import { Breadcrumb } from '@/components/breadcrumb'
import { SchemaRenderer } from '@/components/SchemaRenderer'
import { getWebPageSchema } from '@/lib/schema-generators'
import { lastUpdated } from '@/data/last-updated.generated'
import { calculators } from '@/data/calculators'
import { mortgageSentence } from '@/lib/finance-math'
import { PAYOFF_SITUATIONS } from '@/lib/calculator-defaults'
import { SITUATION_GROUP } from '@/lib/roi-models'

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

const SITUATION_PAGE = '/calculators/alternative-funding-roi-calculator'
const FEATURED = 'bank-loan-vs-merchant-cash-advance-calculator'
const MODES = ['return', 'cost-only'] as const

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
            <p className="text-sm leading-relaxed text-gray-700">
              Common reasons business owners need money, and what each one costs. {mortgageSentence()} These calculators do the same for business funding.
            </p>
          </FadeIn>
        </Container>
      </Section>

      <Section className="py-12 bg-white">
        <Container>
          <div className="mx-auto max-w-4xl space-y-10">
            <div>
              <h2 className="mb-1 text-2xl font-semibold text-olive-900">Start with your situation</h2>
              <p className="mb-5 text-sm text-gray-700">Why do you need the money? We fill in typical numbers.</p>
              <div className="space-y-3">
                {MODES.map(mode => (
                  <div key={mode} className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-gray-600">{SITUATION_GROUP[mode]}</span>
                    {PAYOFF_SITUATIONS.filter(s => s.mode === mode).map(s => (
                      <Link
                        key={s.id}
                        href={`${SITUATION_PAGE}?situation=${s.id}`}
                        className="relative z-10 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-[#323b1e] transition-colors hover:border-[#65773d] hover:bg-[#eef1e3]"
                      >
                        {s.label}
                      </Link>
                    ))}
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h2 className="mb-1 text-2xl font-semibold text-olive-900">Or start with an offer you have</h2>
              <p className="text-sm text-gray-700">Pick the kind of funding you were offered.</p>
            </div>
            {GROUPS.map(group => (
              <div key={group.id}>
                <h2 className="mb-1 text-2xl font-semibold text-olive-900">{group.title}</h2>
                <p className="mb-5 text-sm text-gray-700">{group.blurb}</p>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {calculators
                    .filter(c => c.group === group.id && c.id !== FEATURED)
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
