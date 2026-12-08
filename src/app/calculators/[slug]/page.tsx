import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Section, Container, Heading, Text, FadeIn } from '@/components/ui'
import { Breadcrumb } from '@/components/breadcrumb'
import { SchemaRenderer } from '@/components/SchemaRenderer'
import { getFAQPageSchema, getWebPageSchema } from '@/lib/schema-generators'
import { lastUpdated } from '@/data/last-updated.generated'
import { getCalculator, getCalculatorIds } from '@/data/calculators'
import { fundingSolutions } from '@/data/solutions'
import { FAQSection } from '@/components/FAQSection'
import { RelatedSolutions } from '@/components/RelatedSolutions'
import { COLORS } from '@/lib/colors'
import { workedExample } from '@/lib/calculator-examples'
import { FactorRateCalculator } from '@/components/calculators/factor-rate-calculator'
import { LoanCostCalculator } from '@/components/calculators/loan-cost-calculator'
import { CompareOffersCalculator } from '@/components/calculators/compare-offers-calculator'
import { FactoringCalculator } from '@/components/calculators/factoring-calculator'

interface Props {
  params: Promise<{ slug: string }>
}

const TOOLS: Record<string, () => React.JSX.Element> = {
  'factor-rate-to-apr': FactorRateCalculator,
  'total-cost-of-a-loan': LoanCostCalculator,
  'compare-offers': CompareOffersCalculator,
  'invoice-factoring-cost': FactoringCalculator,
}

export async function generateStaticParams() {
  return getCalculatorIds().map(slug => ({ slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const c = getCalculator(slug)
  if (!c) return { title: 'Calculator Not Found | Serve Funding' }

  return {
    title: `${c.title} | Serve Funding`,
    description: c.excerpt,
    alternates: { canonical: `https://servefunding.com/calculators/${c.id}` },
    openGraph: {
      title: c.title,
      description: c.excerpt,
      url: `https://servefunding.com/calculators/${c.id}`,
      siteName: 'Serve Funding',
      type: 'website',
      images: [
        {
          url: 'https://servefunding.com/Logo_Full-color_long_samecolor-1.webp',
          width: 1024,
          height: 728,
          alt: c.title,
        },
      ],
    },
  }
}

export default async function CalculatorPage({ params }: Props) {
  const { slug } = await params
  const c = getCalculator(slug)
  const Tool = TOOLS[slug]
  if (!c || !Tool) notFound()

  const url = `https://servefunding.com/calculators/${c.id}`
  const example = workedExample(c.id)
  const dateModified = lastUpdated('src/data/calculators.ts')

  const appSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    '@id': `${url}#app`,
    name: c.name,
    url,
    description: c.excerpt,
    applicationCategory: 'FinanceApplication',
    operatingSystem: 'Any',
    browserRequirements: 'Requires JavaScript',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    publisher: { '@type': 'Organization', '@id': 'https://servefunding.com' },
  }

  return (
    <>
      <SchemaRenderer
        schema={getWebPageSchema({ url, name: c.h1, description: c.excerpt, dateModified })}
      />
      <SchemaRenderer schema={appSchema} />
      <SchemaRenderer schema={getFAQPageSchema(c.faqs)} />

      <Breadcrumb items={[{ label: 'Calculators', href: '/calculators' }, { label: c.name }]} />

      <Section className="pt-32 pb-8 bg-gradient-to-b from-gray-50 to-white">
        <Container>
          <FadeIn className="max-w-4xl mx-auto">
            <Heading size="h1" className="mb-4 text-[#323b1e]">
              {c.h1}
            </Heading>
            <p
              className="speakable border-l-4 py-1 pl-5 text-lg leading-relaxed text-gray-800"
              style={{ borderColor: COLORS.tertiary }}
            >
              {c.answer}
            </p>
          </FadeIn>
        </Container>
      </Section>

      <Section className="py-8 bg-white">
        <Container>
          <div className="relative z-10 mx-auto max-w-5xl rounded-2xl border border-gray-200 bg-white p-5 md:p-8">
            <Tool />
          </div>
        </Container>
      </Section>

      <Section className="py-8 bg-white">
        <Container>
          <div className="max-w-4xl mx-auto space-y-12">
            <div>
              <Heading size="h2" className="mb-4 text-[#323b1e]">
                How to read the result
              </Heading>
              <ul className="list-disc space-y-2 pl-6 text-gray-800">
                {c.howToRead.map(item => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            {example.length > 0 && (
              <div>
                <Heading size="h2" className="mb-4 text-[#323b1e]">
                  A worked example
                </Heading>
                <div className="space-y-3 text-gray-800">
                  {example.map(p => (
                    <Text key={p}>{p}</Text>
                  ))}
                </div>
              </div>
            )}

            <div>
              <Heading size="h2" className="mb-4 text-[#323b1e]">
                Method and limits
              </Heading>
              <ul className="list-disc space-y-2 pl-6 text-sm text-gray-700">
                {c.method.map(m => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>
          </div>
        </Container>
      </Section>

      <FAQSection
        title="Frequently Asked Questions"
        faqs={c.faqs.map(f => ({ q: f.question, a: f.answer }))}
        background="white"
      />

      <RelatedSolutions
        solutions={c.relatedSolutions
          .map(id => fundingSolutions.find(s => s.id === id))
          .filter((s): s is (typeof fundingSolutions)[number] => Boolean(s))}
      />

      <Section>
        <Container>
          <div className="text-center">
            <Link href="/calculators" className="inline-block hover:underline font-semibold text-olive-green">
              ← Back to All Calculators
            </Link>
          </div>
        </Container>
      </Section>
    </>
  )
}
