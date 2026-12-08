import Link from 'next/link'
import { Section, Container, Heading, Text, Card, StaggerContainer } from '@/components/ui'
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
          <StaggerContainer className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {solutions.map(related => (
              <Link key={related.id} href={`/solutions/${related.id}`} className="h-full block">
                <Card>
                  <Heading size="h3" className="mb-2">
                    {related.title}
                  </Heading>
                  <Text size="sm" className="mb-4 line-clamp-2">
                    {related.whatIs}
                  </Text>
                  <span className="font-semibold text-sm text-olive-green">Learn more about {getTitleAsString(related.title)} →</span>
                </Card>
              </Link>
            ))}
          </StaggerContainer>
        </div>
      </Container>
    </Section>
  )
}
