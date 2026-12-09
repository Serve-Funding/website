/**
 * /llms-full.txt — Full-content GEO endpoint
 *
 * 2026 GEO convention: ship a single, plain-text concatenation of the site's
 * most important content so that AI assistants (ChatGPT search, Perplexity,
 * Claude, Gemini) can ingest the canonical knowledge of the business in one
 * fetch — without crawling 40+ pages and dropping content past their token
 * window.
 *
 * Companion to /llms.txt (which is a short index). This route returns the long
 * form: company profile + every solution + every FAQ + every blog post excerpt
 * with links back to canonical URLs.
 */

import { NextResponse } from 'next/server'
import { companyInfo, founder, coreValues, serveFundingProcess } from '@/data/company-info'
import { fundingSolutions } from '@/data/solutions'
import {
  topLevelFAQs,
  aboutServeFundingFAQs,
  workingCapitalFAQs,
  solutionSpecificFAQs,
  solutionComparisonFAQs,
} from '@/data/faq-data'
import { fundingCases } from '@/data/fundingData'
import { comparisons } from '@/data/comparisons'
import { industries } from '@/data/industries'
import { glossaryTerms } from '@/data/glossary'
import { calculators } from '@/data/calculators'
import { getBlogPosts } from '@/lib/blog-utils'
import { getTitleAsString } from '@/lib/solution-helpers'
import type { FAQ } from '@/types/faq'

export const dynamic = 'force-static'
// Revalidate once a day — content changes are infrequent and stale-by-1-day is fine for AI ingestion.
export const revalidate = 86400

const SITE = 'https://servefunding.com'

function renderFaqList(title: string, faqs: FAQ[]): string {
  if (!faqs.length) return ''
  const items = faqs.map(f => `### ${f.q}\n\n${f.a}`).join('\n\n')
  return `## ${title}\n\n${items}\n`
}

function renderSolutions(): string {
  const blocks = fundingSolutions.map(s => {
    const title = getTitleAsString(s.title)
    const features = (s.features || []).map(f => `- ${f}`).join('\n')
    const bestFor = s.bestFor?.length
      ? `\n\n**Best for:**\n${s.bestFor.map(b => `- ${b}`).join('\n')}`
      : ''
    return [
      `### ${title}`,
      `Canonical URL: ${SITE}/solutions/${s.id}`,
      `Category: ${s.category}`,
      '',
      `**What it is:** ${s.whatIs}`,
      '',
      s.fullDesc,
      '',
      '**Features & terms:**',
      features,
      bestFor,
      s.terms?.length
        ? `\n\n**Terms, costs and timelines:**\n${s.terms.map(t => `- ${t.label}: ${t.value}`).join('\n')}`
        : '',
      s.workedExample ? `\n\n**Worked example:**\n${s.workedExample}` : '',
      s.notFor?.length
        ? `\n\n**When this is the wrong answer:**\n${s.notFor.map(n => `- ${n.who}: ${n.instead}`).join('\n')}`
        : '',
    ].join('\n')
  })
  return `## Funding Solutions\n\n${blocks.join('\n\n---\n\n')}\n`
}

function renderCaseStudies(): string {
  if (!fundingCases.length) return ''
  const blocks = fundingCases.map(c => [
    `### ${c.amount}: ${c.title} (${c.company})`,
    `Industry: ${c.industry} | Funding type: ${c.fundingType} | Timeline: ${c.timeline}`,
    '',
    c.description,
    '',
    c.fullStory,
    '',
    `**Challenge resolved:** ${c.challengeResolved}`,
  ].join('\n'))
  return `## Case Studies\n\n${blocks.join('\n\n---\n\n')}\n`
}

function renderBlogPosts(): string {
  const posts = getBlogPosts()
  if (!posts.length) return ''

  const sorted = [...posts].sort((a, b) => (b.date || '').localeCompare(a.date || ''))
  const blocks = sorted.map(p => {
    const updated = p.lastUpdated ? ` (updated ${p.lastUpdated})` : ''
    return [
      `### ${p.title}`,
      `${SITE}/blog/${p.id}`,
      `Published: ${p.date}${updated} | Author: ${p.author} | Category: ${p.category}`,
      '',
      p.excerpt,
    ].join('\n')
  })
  return `## Blog Posts\n\n${blocks.join('\n\n---\n\n')}\n`
}

function renderCompany(): string {
  const values = coreValues
    .map(v => `- **${v.acronym} (${v.value})**: ${v.description}`)
    .join('\n')
  const process = serveFundingProcess
    .map(s => `${s.step}. **${s.name}**: ${s.description}`)
    .join('\n')

  return [
    `# Serve Funding: Full Knowledge Base`,
    '',
    `> ${companyInfo.description}`,
    '',
    `## Company`,
    '',
    `- Name: ${companyInfo.name}`,
    `- Tagline: ${companyInfo.tagline}`,
    `- Founded: ${companyInfo.founded.year} (${companyInfo.founded.description})`,
    `- Address: ${companyInfo.contact.address.street}, ${companyInfo.contact.address.city}, ${companyInfo.contact.address.state} ${companyInfo.contact.address.zip}`,
    `- Phone: ${companyInfo.contact.phone}`,
    `- Email: ${companyInfo.contact.email}`,
    `- Website: ${SITE}`,
    `- LinkedIn (founder): ${founder.linkedinUrl}`,
    '',
    `## Key Metrics`,
    '',
    `- Total capital facilitated: ${companyInfo.metrics.totalCapitalFacilitated}`,
    `- Total clients served: ${companyInfo.metrics.totalClientsServed}`,
    `- Deal range: $250K – $100MM`,
    `- Funding speed: days to weeks depending on the product (see each solution page)`,
    `- Fee structure: success fee only, earned upon closing of a credit facility, loan or line of credit`,
    `- Lender network: an extensive network of vetted alternative lenders`,
    '',
    `## How to Work With Serve Funding`,
    ``,
    `- **Start here:** a free, no-obligation conversation at https://servefunding.com/discover, or call +1 770-820-7409. A real advisor responds; there is no automated approval.`,
    `- **Cost to the business:** no upfront costs and no retainers. Serve Funding earns a success fee only when a credit facility, loan or line of credit closes, agreed in writing before anything is signed.`,
    `- **Best fit:** established businesses raising $250K to $100MM, especially those a bank has declined or that need capital faster than a bank can move. For revenue-based financing, the sweet spot is companies doing $2MM to $50MM a year: https://servefunding.com/solutions/working-capital-loans`,
    `- **How it works:** as a channel-neutral advisor (not a lender), Serve Funding shops the deal across its lender network and recommends the structure that fits, including saying so when a product is the wrong answer.`,
    `- **What to have ready:** recent business bank statements (twelve months for revenue-based financing, three to six months for most other products), a current accounts-receivable aging if you have one, and a clear explanation of what the money is for.`,
    '',
    `## Founder`,
    '',
    `**${founder.name}**, ${founder.title}`,
    '',
    founder.background,
    '',
    founder.motivation,
    '',
    `Memberships: ${founder.credentials.memberships.join(', ')}`,
    '',
    `## Core Values: TRUST`,
    '',
    values,
    '',
    `## Process: Discovery → Diligence → Delivery`,
    '',
    process,
    '',
  ].join('\n')
}

function renderComparisons(): string {
  if (!comparisons.length) return ''
  const blocks = comparisons.map(c => [
    `### ${c.title}`,
    `${SITE}/compare/${c.id}`,
    `${c.subtitle}`,
    '',
    c.introduction,
    '',
    `**${c.productA.name}:** ${c.productA.positioning} (Speed: ${c.productA.speed} · Cost: ${c.productA.cost} · Range: ${c.productA.range})`,
    `**${c.productB.name}:** ${c.productB.positioning} (Speed: ${c.productB.speed} · Cost: ${c.productB.cost} · Range: ${c.productB.range})`,
  ].join('\n'))
  return `## Head-to-Head Comparisons\n\n${blocks.join('\n\n---\n\n')}\n`
}

function renderIndustries(): string {
  if (!industries.length) return ''
  const blocks = industries.map(ind => [
    `### ${ind.name}`,
    `${SITE}/industries/${ind.id}`,
    ind.hook,
    '',
    ind.introduction,
    '',
    `**Typical challenges:**`,
    ...ind.challenges.map(c => `- ${c}`),
    '',
    `**Recommended solutions (ranked):**`,
    ...ind.recommendedSolutions
      .slice()
      .sort((a, b) => a.rank - b.rank)
      .map(r => `${r.rank}. ${r.solutionId}: ${r.why}`),
    ...(ind.terms?.length
      ? ['', '**Advance rates and eligibility:**', ...ind.terms.map(t => `- ${t.label}: ${t.value}`)]
      : []),
    ...(ind.workedExample ? ['', '**Worked example:**', ind.workedExample] : []),
  ].join('\n'))
  return `## Industry Guides\n\n${blocks.join('\n\n---\n\n')}\n`
}

function renderGlossary(): string {
  if (!glossaryTerms.length) return ''
  const blocks = glossaryTerms.map(t => [
    `### ${t.term}`,
    `${SITE}/glossary#${t.slug}`,
    `**Category:** ${t.category}`,
    '',
    `**Definition:** ${t.shortDefinition}`,
    '',
    t.fullExplanation,
    t.example ? `\n**Example:** ${t.example}` : '',
  ].filter(Boolean).join('\n'))
  return `## Glossary\n\n${blocks.join('\n\n---\n\n')}\n`
}

function renderCalculators(): string {
  const list = (group: 'roi' | 'cost') =>
    calculators
      .filter(c => c.group === group)
      .map(c => `- ${c.name}: ${SITE}/calculators/${c.id}. ${c.answer}`)
      .join('\n')
  return `## Calculators\n\nFree educational calculators for the real cost of business funding and whether it pays for itself, product by product. Estimates only; they quote no lender's or Serve Funding's pricing. Hub: ${SITE}/calculators\n\n### ROI calculators\n\n${list('roi')}\n\n### Cost calculators\n\n${list('cost')}\n`
}

function buildLlmsFull(): string {
  const allFaqs = [
    renderFaqList('Top Questions', topLevelFAQs),
    renderFaqList('About Serve Funding', aboutServeFundingFAQs),
    renderFaqList('Working Capital, MCA & Refinancing', workingCapitalFAQs),
    renderFaqList('Funding Solutions in Detail', solutionSpecificFAQs),
    renderFaqList('Comparing Your Options', solutionComparisonFAQs),
  ].filter(Boolean).join('\n')

  return [
    renderCompany(),
    renderSolutions(),
    `For a side-by-side comparison of all 12 funding solutions, see ${SITE}/solutions/compare`,
    '',
    renderComparisons(),
    renderIndustries(),
    renderGlossary(),
    renderCalculators(),
    renderCaseStudies(),
    allFaqs,
    renderBlogPosts(),
    '',
    `---`,
    `Index version: see ${SITE}/llms.txt`,
    `Generated by Serve Funding's GEO endpoint. All data sourced from the live site at ${SITE}.`,
  ].join('\n\n')
}

export async function GET() {
  const body = buildLlmsFull()
  return new NextResponse(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800',
    },
  })
}
