import type { Metadata } from 'next'
import Link from 'next/link'
import { Section, Container, Heading, Text, FadeIn, Card, StaggerContainer } from '@/components/ui'
import { Breadcrumb } from '@/components/breadcrumb'
import { SchemaRenderer } from '@/components/SchemaRenderer'
import { getWebPageSchema } from '@/lib/schema-generators'
import { lastUpdated } from '@/data/last-updated.generated'
import { calculators } from '@/data/calculators'

export const metadata: Metadata = {
  title: 'Business Funding Cost Calculators | Serve Funding',
  description:
    'Free calculators that show what business funding really costs: factor rate to APR, total loan cost, offer comparison and invoice factoring cost.',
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
              Borrow $300,000, repay about $475,000. The extra is the cost of the money.
            </Text>
            <Text className="text-gray-600">
              These calculators lay a funding offer out like a mortgage statement: what you receive, what you repay, and what the difference works out to per dollar and per year. They are for learning, and they do not quote any lender&apos;s or Serve Funding&apos;s pricing.
            </Text>
          </FadeIn>
        </Container>
      </Section>

      <Section className="py-12 bg-white">
        <Container>
          <StaggerContainer className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl mx-auto">
            {calculators.map(c => (
              <Link key={c.id} href={`/calculators/${c.id}`} className="group">
                <Card padding="md" className="border-2 border-gray-200">
                  <Heading size="h3" className="mb-2 text-[#323b1e] group-hover:text-gold-500 transition-colors">
                    {c.name}
                  </Heading>
                  <Text size="sm" className="text-gray-700">
                    {c.blurb}
                  </Text>
                  <div className="mt-4 text-gold-500 font-semibold text-sm">Open the calculator →</div>
                </Card>
              </Link>
            ))}
          </StaggerContainer>
        </Container>
      </Section>
    </>
  )
}
