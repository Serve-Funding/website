'use client'

import { ReactNode } from 'react'
import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Section, Container, Heading, Text, StaggerContainer } from '@/components/ui'

interface FAQItem {
  q: string
  a: string
  videoId?: string
  videoTranscript?: string
}

interface FAQSectionProps {
  title?: string
  description?: string | ReactNode
  faqs: FAQItem[]
  background?: 'white' | 'gray'
  maxDisplay?: number // Limit how many FAQs to show
  columns?: 1 | 2 // Single or two-column layout
  showTease?: boolean // Show first sentence of answer when collapsed
}

function teaseFrom(answer: string): string {
  const match = answer.match(/^(.+?[.!?])\s/)
  return match ? match[1] : answer.slice(0, 140)
}

function FAQAccordionItem({
  question,
  answer,
  videoId,
  videoTranscript,
  showTease
}: {
  question: string
  answer: string
  videoId?: string
  videoTranscript?: string
  showTease?: boolean
}) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <div className="relative z-10 border border-gray-200 rounded-xl overflow-hidden transition-colors">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full p-6 flex items-center justify-between gap-4 bg-white hover:bg-gray-50 transition-colors text-left"
        aria-expanded={isOpen}
      >
        <div className="flex-1 min-w-0">
          <Heading size="h4">
            {question}
          </Heading>
          {showTease && !isOpen && (
            <Text size="sm" className="text-gray-500 mt-2 line-clamp-1">
              {teaseFrom(answer)}
            </Text>
          )}
        </div>
        <ChevronDown
          size={24}
          className={` flex-shrink-0 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>
      {isOpen && (
        <div className="border-t border-gray-200 bg-gray-50 p-6 space-y-6">
          {/* Text Answer */}
          <Text className="text-gray-700 leading-relaxed">{answer}</Text>

          {/* Video (if available) */}
          {videoId && (
            <div className="space-y-4">
              <div className="rounded-lg overflow-hidden bg-black">
                <iframe
                  src={`https://www.youtube.com/embed/${videoId}`}
                  title={`Video: ${question}`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  loading="lazy"
                  className="w-full aspect-video"
                />
              </div>

              {/* Transcript Toggle */}
              {videoTranscript && (
                <details className="border border-gray-300 rounded-lg overflow-hidden">
                  <summary className="cursor-pointer font-semibold p-4 bg-white hover:bg-gray-100 transition-colors flex items-center gap-2">
                    <span>📄 Video Transcript</span>
                  </summary>
                  <div className="border-t border-gray-300 p-4 bg-white max-h-96 overflow-y-auto">
                    <Text size="sm" className="text-gray-700 whitespace-pre-wrap leading-relaxed">
                      {videoTranscript}
                    </Text>
                  </div>
                </details>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function FAQSection({
  title = "Frequently Asked Questions",
  description,
  faqs,
  background = 'gray',
  maxDisplay,
  columns = 1,
  showTease
}: FAQSectionProps) {
  // Limit FAQs if maxDisplay is set
  const displayFaqs = maxDisplay ? faqs.slice(0, maxDisplay) : faqs

  return (
    <Section background={background}>
      <Container>
        {/* Header */}
        <div className="max-w-3xl mx-auto mb-12 text-center">
          <Heading size="h2">
            {title}
          </Heading>
          {description && (
            <Text size="lg" className="text-gray-700">
              {description}
            </Text>
          )}
        </div>

        {/* FAQ Items */}
        <StaggerContainer
          className={`max-w-${columns === 2 ? '5xl' : '3xl'} mx-auto ${
            columns === 2 ? 'grid grid-cols-1 md:grid-cols-2 gap-6' : 'space-y-4'
          }`}
        >
          {displayFaqs.map((faq, index) => (
            <FAQAccordionItem
              key={`faq-${index}`}
              question={faq.q}
              answer={faq.a}
              videoId={faq.videoId}
              videoTranscript={faq.videoTranscript}
              showTease={showTease}
            />
          ))}
        </StaggerContainer>
      </Container>
    </Section>
  )
}

// Specialized version for inline FAQ (smaller, no section wrapper)
export function InlineFAQ({ faqs, maxDisplay }: { faqs: FAQItem[]; maxDisplay?: number }) {
  const displayFaqs = maxDisplay ? faqs.slice(0, maxDisplay) : faqs

  return (
    <div className="space-y-4">
      {displayFaqs.map((faq, index) => (
        <FAQAccordionItem
          key={`inline-faq-${index}`}
          question={faq.q}
          answer={faq.a}
          videoId={faq.videoId}
          videoTranscript={faq.videoTranscript}
        />
      ))}
    </div>
  )
}

// Version with schema markup for SEO/AIEO
export function FAQSectionWithSchema({
  title = "Frequently Asked Questions",
  description,
  faqs,
  background = 'gray',
  maxDisplay,
  showTease,
  schemaName
}: FAQSectionProps & { schemaName?: string }) {
  const displayFaqs = maxDisplay ? faqs.slice(0, maxDisplay) : faqs

  // Generate schema markup
  const faqSchema: {
    "@context": string
    "@type": string
    mainEntity: Array<{
      "@type": string
      name: string
      acceptedAnswer: {
        "@type": string
        text: string
      }
    }>
    about?: {
      "@type": string
      name: string
    }
  } = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": displayFaqs.map(faq => ({
      "@type": "Question",
      "name": faq.q,
      "acceptedAnswer": {
        "@type": "Answer",
        "text": faq.a
      }
    }))
  }

  if (schemaName) {
    faqSchema.about = {
      "@type": "FinancialProduct",
      "name": schemaName
    }
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqSchema),
        }}
      />
      <FAQSection
        title={title}
        description={description}
        faqs={displayFaqs}
        background={background}
        showTease={showTease}
      />
    </>
  )
}
