import Link from 'next/link'
import { Section, Container, Heading, Text } from '@/components/ui'
import { getTitleAsString } from '@/lib/solution-helpers'
import type { fundingSolutions } from '@/data/solutions'

type Solution = (typeof fundingSolutions)[number]

export function RelatedSolutions({ solutions }: { solutions: Solution[] }) {
  if (solutions.length === 0) return null
  return (
    <Section>
      <Container>
        <div className="max-w-4xl mx-auto">
          <Heading size="h2" className="mb-6">Other Funding Solutions</Heading>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {solutions.map(related => (
              <Link
                key={related.id}
                href={`/solutions/${related.id}`}
                aria-label={`Learn more about ${getTitleAsString(related.title)}`}
                className="relative z-10 flex h-full flex-col rounded-xl border border-gray-200 bg-white p-6 transition-colors hover:border-gold-500"
              >
                <h3 className="mb-2 text-lg font-semibold leading-snug text-olive-900">
                  {getTitleAsString(related.title)}
                </h3>
                <Text size="sm" className="mb-4 line-clamp-3 text-gray-700">
                  {related.whatIs}
                </Text>
                <span className="mt-auto text-sm font-semibold text-olive-green">Learn more →</span>
              </Link>
            ))}
          </div>
        </div>
      </Container>
    </Section>
  )
}
