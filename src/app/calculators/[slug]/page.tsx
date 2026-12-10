import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Section, Container, Heading, FadeIn } from '@/components/ui'
import { Breadcrumb } from '@/components/breadcrumb'
import { SchemaRenderer } from '@/components/SchemaRenderer'
import { getFAQPageSchema, getWebPageSchema } from '@/lib/schema-generators'
import { routeLastModified } from '@/data/last-updated.generated'
import { calculators, getCalculator, getCalculatorIds } from '@/data/calculators'
import { COST_TWIN } from '@/data/roi-calculators'
import { fundingSolutions } from '@/data/solutions'
import { FAQSection } from '@/components/FAQSection'
import { RelatedSolutions } from '@/components/RelatedSolutions'
import { COLORS } from '@/lib/colors'
import { workedExample } from '@/lib/calculator-examples'
import { CalculatorHost } from '@/components/calculators/calculator-host'

interface Props {
  params: Promise<{ slug: string }>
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
  if (!c) notFound()

  const url = `https://servefunding.com/calculators/${c.id}`
  const example = workedExample(c.id)
  const dateModified = routeLastModified('/calculators/[slug]').toISOString().slice(0, 10)
  const updated = new Date(`${dateModified}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const twinId = COST_TWIN[c.id]
  const twin = twinId ? getCalculator(twinId) : undefined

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
    dateModified,
    inLanguage: 'en-US',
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

      <Section className="pt-5! pb-2! bg-white">
        <Container>
          <FadeIn className="max-w-6xl mx-auto">
            <Heading size="h1" className="mb-3! text-[28px]! md:text-[32px]! lg:text-[36px]! text-[#323b1e]">
              {c.h1}
            </Heading>
            <p className="speakable max-w-3xl text-base leading-relaxed text-gray-800">{c.answer}</p>
            <p className="mt-2 text-xs text-gray-600">Updated {updated}</p>
          </FadeIn>
        </Container>
      </Section>

      <Section className="py-3! bg-white">
        <Container>
          <div className="relative z-10 mx-auto max-w-6xl rounded-2xl border border-gray-200 bg-white p-5 md:p-7">
            <CalculatorHost slug={c.id} />
          </div>
        </Container>
      </Section>

      <Section className="py-5! bg-white">
        <Container>
          <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[minmax(0,1fr)_260px]">
            <div>
              <h2 className="mb-2 text-xl font-semibold text-[#323b1e]">How to use this calculator</h2>
              <ul className="list-disc space-y-1.5 pl-6 text-gray-800">
                {c.howToRead.map(item => (
                  <li key={item}>{item}</li>
                ))}
              </ul>

              {example.length > 0 && (
                <>
                  <h2 className="mb-2 mt-8 text-xl font-semibold text-[#323b1e]">A worked example</h2>
                  <p className="text-gray-800">{example.join(' ')}</p>
                </>
              )}

              <details className="mt-8 rounded-md border border-gray-200 px-4 py-2">
                <summary className="cursor-pointer text-sm font-semibold text-[#323b1e]">How we calculate</summary>
                <ul className="mt-2 list-disc space-y-1.5 pb-1 pl-5 text-sm text-gray-700">
                  {c.method.map(m => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </details>
              <p className="mt-3 text-sm text-gray-600">Estimates for learning. Not an offer or advice.</p>
              {twin && (
                <p className="mt-1 text-sm text-gray-600">
                  Just the yearly cost?{' '}
                  <Link href={`/calculators/${twin.id}`} className="font-semibold text-[#323b1e] underline underline-offset-2 hover:text-[#65773d]">
                    {twin.name}
                  </Link>
                </p>
              )}
            </div>

            <aside aria-label="More calculators" className="self-start rounded-xl bg-[#f4f6ec] p-5">
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[#323b1e]">More calculators</h2>
              <ul className="space-y-2 text-sm">
                {calculators
                  .filter(x => x.id !== c.id)
                  .map(x => (
                    <li key={x.id}>
                      <Link href={`/calculators/${x.id}`} className="text-[#323b1e] underline-offset-2 hover:text-[#65773d] hover:underline">
                        {x.name}
                      </Link>
                    </li>
                  ))}
              </ul>
            </aside>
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
