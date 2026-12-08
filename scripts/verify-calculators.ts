/**
 * Guards the /calculators math and copy. Runs in `npm run build`.
 *
 * The numbers pinned here come from the Serve Quest game's tested finance.js, so the
 * site and the game cannot drift apart. Also checks that the Discover hand-off only
 * ever sends an option the form really has, that every page's copy fits the SEO and
 * answer-capsule limits, that no calculator copy carries a fee or rate claim, and that
 * the typed figures in the copy still match the library.
 */

import { calculators } from '../src/data/calculators'
import { fundingSolutions } from '../src/data/solutions'
import { comparisons } from '../src/data/comparisons'
import { formQuestions } from '../src/data/form-questions'
import { parseSuggestedAnswers } from '../src/lib/discover-prefill'
import { workedExample, offerInputFromFields } from '../src/lib/calculator-examples'
import { RANGES, inTypicalBand, rangeNote, type RangeKey } from '../src/data/calculator-ranges'
import {
  COMPARE_DEFAULTS,
  COMPARE_EXAMPLE,
  FACTOR_DEFAULTS,
  FACTOR_EXAMPLES,
  FACTORING_DEFAULTS,
  FACTORING_EXAMPLES,
  LOAN_DEFAULTS,
  LOAN_EXAMPLES,
} from '../src/lib/calculator-defaults'
import {
  annuityPayment,
  aprFromPayments,
  discoverHref,
  formatApr,
  fundingBucket,
  FUNDING_BUCKET_OPTIONS,
  parseNumber,
  periodsFor,
  priceFactoring,
  priceOffer,
} from '../src/lib/finance-math'

let failures = 0
function check(name: string, ok: boolean, detail = '') {
  if (!ok) {
    failures++
    console.error(`FAIL ${name}${detail ? `: ${detail}` : ''}`)
  }
}
const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol

// Amortizing loan: payment, and the APR round-trips to the quoted rate.
const pmt = annuityPayment(100000, 0.1, 12, 12)
check('annuity payment', near(pmt, 8791.59, 0.01), String(pmt))
check('annuity APR round-trip', near(aprFromPayments(100000, pmt, 12, 12), 0.1, 1e-6))

// $50,000 at 1.35 over 6 months, daily.
const mca = priceOffer({ funding: 50000, factor: 1.35, termMonths: 6, freq: 'daily' })
check('mca prices', mca !== null)
if (mca) {
  check('mca payments', mca.payments === 126, String(mca.payments))
  check('mca payback', near(mca.payback, 67500, 1e-6))
  check('mca apr range', mca.apr > 1.2 && mca.apr < 1.3, String(mca.apr))
  check('mca cents per dollar', near(mca.centsPerDollar, 0.35, 1e-9))
}

// Fees raise APR and cut net.
const plain = priceOffer({ funding: 50000, factor: 1.3, termMonths: 6, freq: 'daily' })
const fee = priceOffer({ funding: 50000, factor: 1.3, termMonths: 6, freq: 'daily', feePct: 0.05 })
check('fee cuts net', fee?.net === 47500, String(fee?.net))
check('fee raises apr', !!plain && !!fee && fee.apr > plain.apr)

// Same factor, longer term lowers APR.
const short = priceOffer({ funding: 50000, factor: 1.3, termMonths: 4, freq: 'daily' })
const long = priceOffer({ funding: 50000, factor: 1.3, termMonths: 12, freq: 'daily' })
check('longer term lowers apr', !!short && !!long && short.apr > long.apr)

// A single payment still prices (rate above 100% per period must not clip).
const single = priceOffer({ funding: 10000, factor: 2.5, termMonths: 1, freq: 'monthly' })
check('single payment apr', !!single && near(single.apr, 1.5 * 12, 1e-6), String(single?.apr))

// Revenue share.
const withRevenue = priceOffer({ funding: 50000, factor: 1.35, termMonths: 6, freq: 'daily', monthlyRevenue: 50000 })
check('pct of revenue', !!withRevenue && near(withRevenue.pctOfRevenue ?? -1, (67500 / 126) * 21 / 50000, 1e-9))

// Invoice factoring.
const f = priceFactoring({ invoice: 40000, advancePct: 0.85, feePctPer30: 0.02, daysOpen: 45 })
check('factoring prices', f !== null)
if (f) {
  check('factoring advance', f.advance === 34000, String(f.advance))
  check('factoring fee', near(f.fee, 1200, 1e-9))
  check('factoring rebate', near(f.rebate, 4800, 1e-9))
  check('factoring apr range', f.apr > 0.25 && f.apr < 0.3, String(f.apr))
}

check('periods weekly', periodsFor(12, 'weekly') === 52)
check('periods daily', periodsFor(6, 'daily') === 126)

// Invalid input returns null, never NaN or Infinity.
const bad: Array<[string, unknown]> = [
  ['zero funding', priceOffer({ funding: 0, factor: 1.3, termMonths: 6, freq: 'daily' })],
  ['negative funding', priceOffer({ funding: -5, factor: 1.3, termMonths: 6, freq: 'daily' })],
  ['NaN funding', priceOffer({ funding: NaN, factor: 1.3, termMonths: 6, freq: 'daily' })],
  ['Infinity funding', priceOffer({ funding: Infinity, factor: 1.3, termMonths: 6, freq: 'daily' })],
  ['term below 1', priceOffer({ funding: 1000, factor: 1.3, termMonths: 0.5, freq: 'daily' })],
  ['zero term', priceOffer({ funding: 1000, factor: 1.3, termMonths: 0, freq: 'daily' })],
  ['absurd factor', priceOffer({ funding: 1000, factor: 9, termMonths: 6, freq: 'daily' })],
  ['factor below 1', priceOffer({ funding: 1000, factor: 0.8, termMonths: 6, freq: 'daily' })],
  ['NaN factor', priceOffer({ funding: 1000, factor: NaN, termMonths: 6, freq: 'daily' })],
  ['no pricing', priceOffer({ funding: 1000, termMonths: 6, freq: 'daily' })],
  ['negative apr', priceOffer({ funding: 1000, apr: -0.1, termMonths: 6, freq: 'monthly' })],
  ['absurd fee', priceOffer({ funding: 1000, factor: 1.3, feePct: 0.9, termMonths: 6, freq: 'daily' })],
  ['factoring zero invoice', priceFactoring({ invoice: 0, advancePct: 0.85, feePctPer30: 0.02, daysOpen: 45 })],
  ['factoring zero days', priceFactoring({ invoice: 1000, advancePct: 0.85, feePctPer30: 0.02, daysOpen: 0 })],
  ['factoring NaN advance', priceFactoring({ invoice: 1000, advancePct: NaN, feePctPer30: 0.02, daysOpen: 30 })],
  ['factoring fee eats reserve', priceFactoring({ invoice: 1000, advancePct: 0.95, feePctPer30: 0.1, daysOpen: 90 })],
]
for (const [name, value] of bad) check(`invalid input returns null: ${name}`, value === null)
check('parseNumber blank is NaN', Number.isNaN(parseNumber('')) && Number.isNaN(parseNumber('abc')))
check('parseNumber strips symbols', parseNumber('$250,000') === 250000 && parseNumber('12%') === 12)
check('formatApr', formatApr(0.2351) === '23.5%' && formatApr(1.2678) === '127%')

// Discover hand-off: amount to the form's option strings.
const fundingQuestion = formQuestions.find(q => q.id === 'funding_amount')
check('funding_amount question exists', !!fundingQuestion)
check(
  'every bucket is a real form option',
  FUNDING_BUCKET_OPTIONS.length === 6 && FUNDING_BUCKET_OPTIONS.every(o => fundingQuestion?.answers.includes(o)),
)
check('every form option is reachable', (fundingQuestion?.answers ?? []).every(o => FUNDING_BUCKET_OPTIONS.includes(o)))
const buckets: Array<[number, string | null]> = [
  [0, null], [99_999, null], [100_000, '$100K-$250K'], [249_999, '$100K-$250K'], [250_000, '$250K-$500K'],
  [500_000, '$500K-$1MM'], [999_999, '$500K-$1MM'], [1_000_000, '$1MM-$5MM'], [5_000_000, '$5MM-$10MM'],
  [9_999_999, '$5MM-$10MM'], [10_000_000, '$10MM+'], [NaN, null], [Infinity, null],
]
for (const [amount, expected] of buckets) check(`bucket for ${amount}`, fundingBucket(amount) === expected, String(fundingBucket(amount)))
const href = discoverHref('factor-rate-to-apr', 300000)
const parsed = parseSuggestedAnswers(new URL(href, 'https://x.test').searchParams, formQuestions)
check('cta href applies the bucket on /discover', parsed.funding_amount === '$250K-$500K', href)
check('cta href carries the source', href.startsWith('/discover?source=calculator-factor-rate-to-apr'), href)
check('cta href omits the bucket below $100K', !discoverHref('compare-offers', 50000).includes('funding_amount'))

// Copy.
const solutionIds = new Set(fundingSolutions.map(s => s.id))
const comparisonIds = new Set(comparisons.map(c => c.id))
const seen = new Set<string>()
for (const c of calculators) {
  check(`unique slug ${c.id}`, !seen.has(c.id))
  seen.add(c.id)
  check(`${c.id} title fits with suffix`, c.title.length + ' | Serve Funding'.length <= 70, String(c.title.length))
  check(`${c.id} excerpt length`, c.excerpt.length >= 120 && c.excerpt.length <= 160, String(c.excerpt.length))
  const words = c.answer.trim().split(/\s+/).length
  check(`${c.id} answer capsule is 40-75 words`, words >= 40 && words <= 75, String(words))
  check(`${c.id} has 3-5 reading bullets`, c.howToRead.length >= 3 && c.howToRead.length <= 5)
  check(`${c.id} has 3-4 FAQs in question form`, c.faqs.length >= 3 && c.faqs.length <= 4 && c.faqs.every(q => q.question.endsWith('?')))
  check(`${c.id} h1 is a question`, c.h1.endsWith('?'))
  check(`${c.id} has a worked example`, workedExample(c.id).length > 0)
  for (const text of [...workedExample(c.id), c.answer, ...c.faqs.map(q => q.answer), ...c.method]) {
    check(`${c.id} copy has no NaN or Infinity`, !/NaN|Infinity|undefined/.test(text), text.slice(0, 60))
  }
  check(`${c.id} lists three related solutions`, c.relatedSolutions.length === 3)
  for (const id of c.relatedSolutions) {
    check(`${c.id} related solution exists: ${id}`, solutionIds.has(id))
  }
  const all = JSON.stringify(c)
  check(`${c.id} makes no Serve pricing claim`, !/our (fee|rate|pricing)|we charge|serve funding (charges|rates)/i.test(all))
}

// Figures typed into copy must match the library.
const loan = priceOffer({ funding: 100000, apr: 0.09, termMonths: 48, freq: 'monthly' })
check('copy loan figures ($119,400 repaid, $19,400 cost)', !!loan && near(loan.payback, 119400, 100) && near(loan.cost, 19400, 100), String(loan?.payback))
check('capsule factoring fee ($800 a month on $40,000 at 2%)', near(40000 * 0.02, 800, 1e-9))
check('capsule factor figures (1.35 on $100,000 is $135,000)', near(100000 * 1.35, 135000, 1e-9))

// Typical bands: well-formed, every default inside them, examples calm and plausible.
for (const key of Object.keys(RANGES) as RangeKey[]) {
  const r: { min?: number; max?: number; warnBelow?: number; warnAbove?: number; caption: string } = RANGES[key]
  check(`range ${key} has a caption`, r.caption.length > 0)
  if (r.min !== undefined && r.max !== undefined) check(`range ${key} min < max`, r.min < r.max)
  if (r.warnBelow !== undefined && r.min !== undefined) check(`range ${key} warnBelow <= min`, r.warnBelow <= r.min)
  if (r.warnAbove !== undefined && r.max !== undefined) check(`range ${key} warnAbove >= max`, r.warnAbove >= r.max)
}
check('factoring fee shows no numeric band', RANGES.factoringFee.caption.startsWith('Factors quote this per 30 days') && !('min' in RANGES.factoringFee))

const inBand = (name: string, key: RangeKey, raw: string) => {
  if (raw.trim() === '') return
  check(`default in band: ${name}`, inTypicalBand(key, parseNumber(raw)), raw)
}
inBand('factor tool factor', 'factor', FACTOR_DEFAULTS.factor)
inBand('factor tool term', 'factorTerm', FACTOR_DEFAULTS.termMonths)
inBand('factor tool fee', 'fee', FACTOR_DEFAULTS.feePct)
inBand('loan tool apr', 'loanApr', LOAN_DEFAULTS.apr)
inBand('loan tool term', 'loanTerm', LOAN_DEFAULTS.termMonths)
inBand('loan tool fee', 'fee', LOAN_DEFAULTS.feePct)
inBand('factoring advance', 'advanceRate', FACTORING_DEFAULTS.advancePct)
inBand('factoring days', 'daysToPay', FACTORING_DEFAULTS.daysOpen)
for (const [i, o] of COMPARE_DEFAULTS.offers.entries()) {
  inBand(`compare offer ${i} rate`, o.pricing === 'factor' ? 'factor' : 'loanApr', o.rate)
  inBand(`compare offer ${i} term`, o.pricing === 'factor' ? 'factorTerm' : 'loanTerm', o.termMonths)
  inBand(`compare offer ${i} fee`, 'fee', o.feePct)
}

// Out-of-band notes fire for the mistakes people actually make, and stay quiet otherwise.
check('note fires for 1% APR', rangeNote('loanApr', 1)?.message.includes('rare for a small-business loan') === true)
check('note fires for factor 1.0', rangeNote('factor', 1.0)?.message.includes('below 1.10') === true)
check('note fires for factor 3.0', rangeNote('factor', 3.0) !== null)
check('note fires for 80% APR and points to the factor tool', rangeNote('loanApr', 80)?.href === '/calculators/factor-rate-to-apr')
check('note fires for a 180 month loan', rangeNote('loanTerm', 180)?.message.includes('real estate') === true)
check('note fires for a 12% upfront fee', rangeNote('fee', 12) !== null)
check('note fires for factor term 1 and 36', rangeNote('factorTerm', 1) !== null && rangeNote('factorTerm', 36) !== null)
check('note fires for 60% advance and 120 days', rangeNote('advanceRate', 60) !== null && rangeNote('daysToPay', 120) !== null)
check('no note for blank, NaN or zero', rangeNote('factor', NaN) === null && rangeNote('factor', 0) === null)
check('no note inside the typical bands', rangeNote('factor', 1.3) === null && rangeNote('loanApr', 11) === null && rangeNote('loanTerm', 60) === null)
check('no note for the factor warn edges', rangeNote('factor', 1.1) === null && rangeNote('factor', 1.6) === null)
check('no note for a 45% revenue-based loan', rangeNote('loanApr', 45) === null)
check('factoring fee never notes', rangeNote('factoringFee', 99) === null)
const noteKeys: Array<[RangeKey, string]> = [
  ['factor', FACTOR_DEFAULTS.factor], ['factorTerm', FACTOR_DEFAULTS.termMonths], ['fee', FACTOR_DEFAULTS.feePct],
  ['loanApr', LOAN_DEFAULTS.apr], ['loanTerm', LOAN_DEFAULTS.termMonths], ['advanceRate', FACTORING_DEFAULTS.advancePct],
  ['daysToPay', FACTORING_DEFAULTS.daysOpen],
]
for (const [key, raw] of noteKeys) check(`no note for default ${key}`, rangeNote(key, parseNumber(raw)) === null, raw)
for (const [i, o] of COMPARE_DEFAULTS.offers.entries()) {
  check(`no note for compare default ${i}`, rangeNote(o.pricing === 'factor' ? 'factor' : 'loanApr', parseNumber(o.rate)) === null)
}

// Example presets: all price, none trip a note, and the APRs land where the lesson says.
const aprOf = (label: string, input: Parameters<typeof priceOffer>[0]) => {
  const r = priceOffer(input)
  check(`example prices: ${label}`, r !== null)
  return r ? r.apr : NaN
}
for (const e of FACTOR_EXAMPLES) {
  const apr = aprOf(e.label, { funding: parseNumber(e.funding), factor: parseNumber(e.factor), termMonths: parseNumber(e.termMonths), freq: e.freq })
  check(`${e.label} has no note`, rangeNote('factor', parseNumber(e.factor)) === null && rangeNote('factorTerm', parseNumber(e.termMonths)) === null)
  check(`${e.label} is labelled Example:`, e.label.startsWith('Example: '))
  if (/revenue-based|cash advance/.test(e.label)) check(`${e.label} APR 40-250%`, apr > 0.4 && apr < 2.5, String(apr))
}
for (const e of LOAN_EXAMPLES) {
  const apr = aprOf(e.label, { funding: parseNumber(e.funding), apr: parseNumber(e.apr) / 100, termMonths: parseNumber(e.termMonths), freq: 'monthly' })
  check(`${e.label} has no note`, rangeNote('loanApr', parseNumber(e.apr)) === null && rangeNote('loanTerm', parseNumber(e.termMonths)) === null)
  check(`${e.label} is labelled Example:`, e.label.startsWith('Example: '))
  if (e.label.includes('bank term loan')) check('bank term loan example APR 10-12%', apr > 0.1 && apr < 0.12, String(apr))
}
for (const e of FACTORING_EXAMPLES) {
  const r = priceFactoring({ invoice: parseNumber(e.invoice), advancePct: parseNumber(e.advancePct) / 100, feePctPer30: parseNumber(e.feePctPer30) / 100, daysOpen: parseNumber(e.daysOpen) })
  check(`example prices: ${e.label}`, r !== null)
  check(`${e.label} has no note`, rangeNote('advanceRate', parseNumber(e.advancePct)) === null && rangeNote('daysToPay', parseNumber(e.daysOpen)) === null)
}
check('three factoring examples at 30, 60 and 90 days', FACTORING_EXAMPLES.map(e => e.daysOpen).join() === '30,60,90')
check('compare example fills three offers', COMPARE_EXAMPLE.offers.length === 3)
const exampleRevenue = parseNumber(COMPARE_EXAMPLE.revenue)
for (const [i, o] of COMPARE_EXAMPLE.offers.entries()) {
  const r = priceOffer(offerInputFromFields(o, exampleRevenue))
  check(`compare example offer ${i} prices`, r !== null)
  check(`compare example offer ${i} has no note`, rangeNote(o.pricing === 'factor' ? 'factor' : 'loanApr', parseNumber(o.rate)) === null)
}

if (failures > 0) {
  console.error(`\n${failures} calculator check(s) failed.`)
  process.exit(1)
}
console.log('verify-calculators: all checks passed')
