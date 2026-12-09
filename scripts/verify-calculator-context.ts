/**
 * Guards the calculator-to-conversation hand-off: what is stored when a visitor leaves a calculator for /discover,
 * how it is cleaned, when it expires, and the exact fields that join the portal lead. Runs in `npm run build`.
 */

import { readFileSync } from 'node:fs'
import { getCalculatorIds } from '../src/data/calculators'
import { CALCULATOR_SLUGS } from '../src/lib/calculator-slugs'
import {
  buildSummary,
  clearCalculatorContext,
  CONTEXT_KEY,
  CONTEXT_TTL_MS,
  portalCalculatorFields,
  readCalculatorContext,
  sanitizeContext,
  sanitizeSummary,
  SUMMARY_MAX,
  writeCalculatorContext,
} from '../src/lib/calculator-context'

let failures = 0
function check(name: string, ok: boolean, detail = '') {
  if (!ok) {
    failures++
    console.error(`FAIL ${name}${detail ? `: ${detail}` : ''}`)
  }
}

class MemoryStorage {
  private data = new Map<string, string>()
  getItem(k: string) { return this.data.get(k) ?? null }
  setItem(k: string, v: string) { this.data.set(k, v) }
  removeItem(k: string) { this.data.delete(k) }
}

const NOW = Date.UTC(2026, 11, 8, 15, 0, 0)
const SLUG = 'merchant-cash-advance-roi-calculator'
const SUMMARY = 'Merchant Cash Advance ROI: $100,000 advance, 1.35 factor over 6 months, expects $250,000 revenue at 20% margin; cost $35,000; net gain $15,000'

check('storage key', CONTEXT_KEY === 'serve_calculator_context')
check('time to live is 24 hours', CONTEXT_TTL_MS === 24 * 60 * 60 * 1000)
check('summary cap is 300', SUMMARY_MAX === 300)

// The allow-list is exactly the calculator pages.
check('allow-list matches the pages', CALCULATOR_SLUGS.length === getCalculatorIds().length && CALCULATOR_SLUGS.every(s => getCalculatorIds().includes(s)))

// Builder.
check('builder joins name, facts and results', buildSummary('Loan Cost', '$100,000 at 9% over 48 months', ['repay $119,400', 'interest $19,400']) === 'Loan Cost: $100,000 at 9% over 48 months; repay $119,400; interest $19,400')
check('builder caps at 300 characters', buildSummary('X', 'a'.repeat(900)).length <= 300 && buildSummary('X', 'a'.repeat(900)).length > 250)

// Sanitiser.
check('summary strips control characters', sanitizeSummary('a\u0000b\u0007c\u001bd\ne\tf g\u007fh') === 'a b c d e f g h')
check('summary collapses whitespace and trims', sanitizeSummary('  one   two \n three  ') === 'one two three')
check('summary caps at 300', sanitizeSummary('x'.repeat(1000)).length === 300)
check('summary drops email-shaped text (no personal details travel)', sanitizeSummary('cost $5 mail me at jo@example.com now') === 'cost $5 mail me at now')
check('non-strings become empty', sanitizeSummary(42) === '' && sanitizeSummary(null) === '' && sanitizeSummary({}) === '')
check('a clean summary passes unchanged', sanitizeSummary(SUMMARY) === SUMMARY)

// Context validation: slug allow-list, freshness.
const fresh = { slug: SLUG, summary: SUMMARY, ts: NOW - 1000 }
check('a fresh context is accepted', sanitizeContext(fresh, NOW)?.slug === SLUG)
check('unknown slug is rejected', sanitizeContext({ ...fresh, slug: 'hack-the-planet' }, NOW) === null)
check('slug case and padding matter', sanitizeContext({ ...fresh, slug: 'Merchant-Cash-Advance-ROI-Calculator' }, NOW) === null && sanitizeContext({ ...fresh, slug: ` ${SLUG}` }, NOW) === null)
check('23h59m is still valid, 24h01m is not', sanitizeContext({ ...fresh, ts: NOW - (CONTEXT_TTL_MS - 60_000) }, NOW) !== null && sanitizeContext({ ...fresh, ts: NOW - (CONTEXT_TTL_MS + 60_000) }, NOW) === null)
check('exactly 24 hours is still valid, one second over is not', sanitizeContext({ ...fresh, ts: NOW - CONTEXT_TTL_MS }, NOW) !== null && sanitizeContext({ ...fresh, ts: NOW - CONTEXT_TTL_MS - 1000 }, NOW) === null)
check('a timestamp from the future is rejected', sanitizeContext({ ...fresh, ts: NOW + 3_600_000 }, NOW) === null)
check('malformed values are rejected', [null, undefined, 'x', 7, [], {}, { slug: SLUG }, { ...fresh, ts: 'now' }, { ...fresh, ts: NaN }, { ...fresh, summary: '' }, { ...fresh, summary: 5 }].every(v => sanitizeContext(v, NOW) === null))
check('an oversized stored summary is cut on read', (sanitizeContext({ ...fresh, summary: 'y'.repeat(5000) }, NOW)?.summary.length ?? 0) === 300)

// Write, read, clear.
const store = new MemoryStorage()
check('write stores slug, summary and a timestamp', writeCalculatorContext(store, SLUG, SUMMARY, NOW) && JSON.stringify(JSON.parse(store.getItem(CONTEXT_KEY) ?? '{}')) === JSON.stringify({ slug: SLUG, summary: SUMMARY, ts: NOW }))
check('read returns it inside 24 hours', readCalculatorContext(store, NOW + 3_600_000)?.summary === SUMMARY)
check('read returns nothing after 24 hours', readCalculatorContext(store, NOW + CONTEXT_TTL_MS + 1000) === null)
clearCalculatorContext(store)
check('clear removes it (the unchecked box leaves nothing behind)', store.getItem(CONTEXT_KEY) === null && readCalculatorContext(store, NOW) === null)
check('write refuses an unknown slug or an empty summary', !writeCalculatorContext(store, 'nope', SUMMARY, NOW) && !writeCalculatorContext(store, SLUG, '   ', NOW) && store.getItem(CONTEXT_KEY) === null)
store.setItem(CONTEXT_KEY, '{not json')
check('corrupt storage reads as nothing', readCalculatorContext(store, NOW) === null)
const throwing = { getItem() { throw new Error('blocked') }, setItem() { throw new Error('blocked') }, removeItem() { throw new Error('blocked') } }
check('blocked storage never throws', readCalculatorContext(throwing, NOW) === null && !writeCalculatorContext(throwing, SLUG, SUMMARY, NOW) && (clearCalculatorContext(throwing), true))

// The payload fields: exactly two, only when fresh.
const payloadStore = new MemoryStorage()
writeCalculatorContext(payloadStore, SLUG, SUMMARY, NOW)
const fields = portalCalculatorFields(payloadStore, NOW + 1000)
check('payload fields are calculator_slug and calculator_summary only', JSON.stringify(Object.keys(fields).sort()) === JSON.stringify(['calculator_slug', 'calculator_summary']) && fields.calculator_slug === SLUG && fields.calculator_summary === SUMMARY)
check('no fresh context means no fields', Object.keys(portalCalculatorFields(payloadStore, NOW + CONTEXT_TTL_MS + 5000)).length === 0 && Object.keys(portalCalculatorFields(new MemoryStorage(), NOW)).length === 0 && Object.keys(portalCalculatorFields(null, NOW)).length === 0)

// Wiring: the form hook sends the fields on both events through the one portal payload.
const hook = readFileSync(new URL('../src/hooks/useDealInquiryForm.ts', import.meta.url), 'utf8')
check('the portal payload spreads the calculator fields', /\.\.\.calculatorFields\(\)/.test(hook) && /sendToPortal\('early'\)/.test(hook) && /sendToPortal\('final'/.test(hook))
const ui = readFileSync(new URL('../src/components/calculators/calc-ui.tsx', import.meta.url), 'utf8')
check('the checkbox wording and default', ui.includes('Share my numbers with Serve') && ui.includes('We will share these numbers so you do not repeat them.') && /let shareNumbers = true/.test(ui))
check('the offer-in-hand link stores the context too', /placement: 'offer_in_hand'/.test(ui) && (ui.match(/rememberNumbers\(slug, summary\)/g) ?? []).length === 2)

if (failures > 0) {
  console.error(`\n${failures} calculator-context check(s) failed.`)
  process.exit(1)
}
console.log('verify-calculator-context: all checks passed')
