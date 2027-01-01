import type { Metadata } from 'next'
import Link from 'next/link'
import {
  Section,
  Container,
  Heading,
  Text,
  FadeIn,
} from '@/components/ui'
import { Breadcrumb } from '@/components/breadcrumb'
import { BackToTopButton } from '@/components/back-to-top-button'
import { SchemaRenderer } from '@/components/SchemaRenderer'
import { getWebPageSchema } from '@/lib/schema-generators'
import { lastUpdated } from '@/data/last-updated.generated'
import { CTA } from '@/components/cta'
import { GlossaryText } from '@/components/glossary-text'
import {
  GLOSSARY_TOPICS,
  glossaryTerms,
  getTermsByTopic,
  stripGlossaryMarkup,
  topicId,
} from '@/data/glossary'

export const metadata: Metadata = {
  title: 'Business Financing Glossary | Serve Funding',
  description: `Plain-English definitions of ${glossaryTerms.length} business financing terms: factor rate, lockbox, ABL, MCA, junior liens, UCC-1 filings, and more.`,
  alternates: { canonical: 'https://servefunding.com/glossary' },
  openGraph: {
    title: 'Business Financing Glossary',
    description:
      'Plain-English definitions of business financing terms: factor rate, lockbox, ABL, MCA, junior liens, and more.',
    url: 'https://servefunding.com/glossary',
    siteName: 'Serve Funding',
    type: 'article',
    images: [
      {
        url: 'https://servefunding.com/Logo_Full-color_long_samecolor-1.webp',
        width: 1024,
        height: 728,
        alt: 'Business Financing Glossary',
      },
    ],
  },
}

// One DefinedTermSet that carries every DefinedTerm. The text matches what is visible on the page.
const definedTermSetSchema = {
  '@context': 'https://schema.org',
  '@type': 'DefinedTermSet',
  '@id': 'https://servefunding.com/glossary#set',
  url: 'https://servefunding.com/glossary',
  name: 'Serve Funding Business Financing Glossary',
  description: `Plain-English definitions of ${glossaryTerms.length} business financing terms.`,
  hasDefinedTerm: glossaryTerms.map(t => ({
    '@type': 'DefinedTerm',
    '@id': `https://servefunding.com/glossary#${t.slug}`,
    url: `https://servefunding.com/glossary#${t.slug}`,
    name: t.term,
    termCode: t.slug,
    description: stripGlossaryMarkup(t.shortDefinition),
    inDefinedTermSet: { '@id': 'https://servefunding.com/glossary#set' },
  })),
}

const termsAtoZ = [...glossaryTerms].sort((a, b) =>
  a.term.localeCompare(b.term, 'en', { numeric: true }),
)

function formatUpdated(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

export default function GlossaryPage() {
  const updated = lastUpdated('src/data/glossary.ts')
  const byTopic = getTermsByTopic()
  const topics = GLOSSARY_TOPICS.filter(t => byTopic[t.name]?.length)

  return (
    <>
      <SchemaRenderer
        schema={getWebPageSchema({
          url: 'https://servefunding.com/glossary',
          name: 'Business Financing Glossary',
          dateModified: updated,
        })}
      />
      <SchemaRenderer schema={definedTermSetSchema} />

      <Breadcrumb items={[{ label: 'Glossary' }]} />

      <Section className="pt-32 pb-12 bg-gradient-to-b from-gray-50 to-white">
        <Container>
          <FadeIn className="max-w-3xl mx-auto text-center">
            <Heading size="h1" className="mb-4 text-olive-900">
              Business Financing Glossary
            </Heading>
            <Text size="2xl" className="text-gray-700 mb-3">
              {glossaryTerms.length} terms, defined the way we explain them on a discovery call.
            </Text>
            <Text size="sm" className="text-gray-500 mb-3">
              Last updated {formatUpdated(updated)}
            </Text>
            <Text className="text-gray-600">
              Plain English, no textbook prose, with the analogies Michael Kodinsky uses
              when he&apos;s explaining these on a real call. Use the topics below to
              navigate.
            </Text>
          </FadeIn>
        </Container>
      </Section>

      {/* Topic navigation */}
      <Section className="py-6 bg-white border-b border-gray-200">
        <Container>
          <div className="max-w-4xl mx-auto flex flex-wrap gap-3 justify-center">
            {topics.map(topic => (
              <a
                key={topic.name}
                href={`#${topicId(topic.name)}`}
                className="px-4 py-2 rounded-full bg-gray-100 hover:bg-brand-primary hover:text-white transition-colors text-sm font-medium text-brand-dark"
              >
                {topic.name} ({byTopic[topic.name].length})
              </a>
            ))}
          </div>
          <details className="max-w-4xl mx-auto mt-4 group">
            <summary className="cursor-pointer text-center text-sm font-medium text-brand-primary hover:text-brand-primary">
              Jump to a term (A to Z)
            </summary>
            <ul className="mt-4 columns-1 sm:columns-2 md:columns-3 gap-6 text-sm">
              {termsAtoZ.map(t => (
                <li key={t.slug} className="mb-1.5 break-inside-avoid">
                  <a href={`#${t.slug}`} className="text-brand-primary hover:text-brand-primary hover:underline">
                    {t.term}
                  </a>
                </li>
              ))}
            </ul>
          </details>
        </Container>
      </Section>

      {/* Terms by topic */}
      <Section className="py-12 bg-white">
        <Container>
          <div className="max-w-4xl mx-auto space-y-16">
            {topics.map(topic => (
              <div key={topic.name} id={topicId(topic.name)} className="scroll-mt-32">
                <Heading size="h2" className="mb-2 text-olive-900">
                  {topic.name}
                </Heading>
                <Text className="text-gray-600 mb-6">{topic.description}</Text>
                <div className="space-y-8">
                  {byTopic[topic.name].map(term => (
                    <article
                      key={term.slug}
                      id={term.slug}
                      className="scroll-mt-32 border-b border-gray-200 pb-8 last:border-b-0"
                    >
                      <Heading size="h3" className="mb-2 text-olive-900">
                        {term.term}
                      </Heading>
                      <Text className="text-gray-700 mb-3 font-semibold">
                        <GlossaryText text={term.shortDefinition} />
                      </Text>
                      <Text className="text-gray-700 mb-4 whitespace-pre-line">
                        <GlossaryText text={term.fullExplanation} />
                      </Text>
                      {term.example && (
                        <div className="mb-4 rounded-md border border-gray-200 bg-gray-50 px-4 py-3">
                          <Text size="sm" className="text-gray-800">
                            <strong>Example:</strong> <GlossaryText text={term.example} />
                          </Text>
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        {term.topics.slice(1).map(t => (
                          <a
                            key={t}
                            href={`#${topicId(t)}`}
                            className="px-2.5 py-0.5 rounded-full bg-gray-100 text-brand-dark hover:bg-brand-primary hover:text-white transition-colors"
                          >
                            {t}
                          </a>
                        ))}
                        {term.relatedSolutions?.map(sid => (
                          <Link
                            key={sid}
                            href={`/solutions/${sid}`}
                            className="text-brand-primary hover:underline"
                          >
                            → {sid.replace(/-/g, ' ')}
                          </Link>
                        ))}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Container>
      </Section>

      <CTA
        title="Stuck on a term that isn't here?"
        text="A 20-minute call: we'll explain it plainly, and tell you whether it actually matters for your situation."
        buttonText="Start a Conversation"
        useBG
      />
      <BackToTopButton />
    </>
  )
}
