/**
 * Guards the "See what a funding like this could look like" links on /fundings.
 * Every story either yields a calculator link or has an explicit, recorded reason
 * for none; links use only the published prefill params and never carry story text.
 * Runs in `npm run build`.
 */

import { fundingCases } from '../src/data/fundingData'
import {
  FUNDING_TYPE_PLANS,
  fundingCalculatorLink,
  parseFundingAmount,
} from '../src/lib/funding-calculator-link'

const PARAMS: Record<string, Record<string, [number, number] | string[]>> = {
  'factor-rate-to-apr': { amount: [1000, 100_000_000], factor: [1.01, 2], months: [1, 60], freq: ['daily', 'weekly', 'monthly'] },
  'total-cost-of-a-loan': { amount: [1000, 100_000_000], apr: [1, 100], months: [1, 120], fee: [0, 25] },
  'invoice-factoring-cost': { invoice: [1000, 100_000_000], advance: [50, 100], fee: [0.1, 10], days: [1, 180] },
}

let failures = 0
function fail(msg: string) {
  failures++
  console.error(`FAIL: ${msg}`)
}

const types = [...new Set(fundingCases.map(c => c.fundingType))]
console.log(`Unique fundingTypes (${types.length}):`)
for (const t of types) {
  const plan = FUNDING_TYPE_PLANS[t]
  if (!plan) {
    fail(`fundingType "${t}" has no entry in FUNDING_TYPE_PLANS`)
    continue
  }
  if (plan.calculator === null && !plan.reason) fail(`fundingType "${t}" is null without a reason`)
  console.log(`  ${t} -> ${plan.calculator ?? `none (${plan.reason})`}`)
}

let linked = 0
for (const story of fundingCases) {
  const label = `${story.title} (${story.amount})`
  const amount = parseFundingAmount(story.amount)
  if (amount === null) {
    fail(`${label}: amount does not parse`)
    continue
  }
  const plan = FUNDING_TYPE_PLANS[story.fundingType]
  const link = fundingCalculatorLink(story)
  if (!link) {
    if (plan && plan.calculator !== null) fail(`${label}: expected a link`)
    continue
  }
  linked++

  if (!link.example || /\bNaN\b|undefined/.test(link.example)) fail(`${label}: example caption is empty or broken`)
  const url = new URL(link.href, 'https://example.test')
  const m = /^\/calculators\/([a-z-]+)$/.exec(url.pathname)
  const allowed = m ? PARAMS[m[1]] : undefined
  if (!m || !allowed) {
    fail(`${label}: bad calculator path ${url.pathname}`)
    continue
  }
  if (url.searchParams.get('from') !== 'funding') fail(`${label}: missing from=funding`)
  if (url.searchParams.get('source') !== 'funding-story') fail(`${label}: missing source=funding-story`)

  for (const [key, value] of url.searchParams) {
    if (key === 'from' || key === 'source') continue
    const rule = allowed[key]
    if (!rule) {
      fail(`${label}: unpublished param "${key}"`)
      continue
    }
    if (typeof rule[0] === 'string') {
      if (!(rule as string[]).includes(value)) fail(`${label}: ${key}=${value} not allowed`)
    } else {
      const n = Number(value)
      const [lo, hi] = rule as [number, number]
      if (!Number.isFinite(n) || n < lo || n > hi) fail(`${label}: ${key}=${value} outside ${lo}..${hi}`)
    }
  }

  const haystack = decodeURIComponent(link.href).toLowerCase()
  const texts = [story.company, story.title, story.description, story.fullStory, story.industry].filter(
    (t): t is string => typeof t === 'string' && t.length > 3,
  )
  for (const t of texts) {
    if (haystack.includes(t.toLowerCase())) fail(`${label}: link contains story text "${t.slice(0, 30)}"`)
  }
}

console.log(`${linked}/${fundingCases.length} stories link to a calculator`)
if (failures > 0) {
  console.error(`${failures} failure(s)`)
  process.exit(1)
}
console.log('verify-funding-links: OK')
