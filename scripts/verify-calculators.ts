/**
 * Guards the /calculators math and copy. Runs in `npm run build`.
 *
 * The numbers pinned here come from the Serve Quest game's tested finance.js, so the
 * site and the game cannot drift apart. Also checks that the Discover hand-off only
 * ever sends an option the form really has, that every page's copy fits the SEO and
 * answer-capsule limits, that no calculator copy carries a fee or rate claim, and that
 * the typed figures in the copy still match the library.
 */

import { calculators, getCalculator, getCalculatorIds } from '../src/data/calculators'
import { roiCalculators, roiCalculatorsForSolution, roiConfig, exampleValues, COST_TWIN } from '../src/data/roi-calculators'
import { CALCULATOR_SLUGS } from '../src/lib/calculator-slugs'
import { ASSUMPTION_LINE, ASSUMPTION_METHOD, COST_ONLY_LINE, costOnlySummary, FEES_METHOD, MODELS, ROI_SLUGS, runCostOnly, runRoi, roiSummary, type CostOnlyOutcome, type RoiOutcome } from '../src/lib/roi-models'
import { fundingSolutions } from '../src/data/solutions'
import { comparisons } from '../src/data/comparisons'
import { formQuestions } from '../src/data/form-questions'
import { parseSuggestedAnswers } from '../src/lib/discover-prefill'
import { workedExample, offerInputFromFields } from '../src/lib/calculator-examples'
import { FACTORING_TYPICAL, FEE_FIELD, RANGES, inTypicalBand, rangeNote, type RangeKey } from '../src/data/calculator-ranges'
import {
  COMPARE_DEFAULTS,
  COMPARE_EXAMPLE,
  FACTOR_DEFAULTS,
  FACTOR_EXAMPLES,
  FACTORING_DEFAULTS,
  FACTORING_EXAMPLES,
  LOAN_DEFAULTS,
  LOAN_EXAMPLES,
  PAYOFF_DEFAULTS,
  PAYOFF_SITUATIONS,
  PAYOFF_SITUATION_IDS,
} from '../src/lib/calculator-defaults'
import { parsePrefill, FUNDING_NOTE } from '../src/lib/calculator-prefill'
import { readFileSync } from 'node:fs'
import {
  annuityPayment,
  applyScenario,
  aprFromPayments,
  checkCostOnly,
  evaluateCostOnly,
  formatMoney,
  breakEvenMargin,
  evaluatePayoff,
  expectedProfit,
  longLoanTotals,
  mortgageSentence,
  netGain,
  offerBadges,
  payoffVerdict,
  REFERENCE_STRUCTURES,
  discoverHref,
  formatApr,
  fundingBucket,
  FUNDING_BUCKET_OPTIONS,
  parseNumber,
  periodsFor,
  priceFactoring,
  priceOffer,
  pricePurchaseOrder,
  revolvingCost,
  costOfWaiting,
  paybackMonths,
} from '../src/lib/finance-math'

let failures = 0
const words = (t: string) => t.trim().split(/\s+/).length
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
  const wc = (t: string) => t.trim().split(/\s+/).length
  check(`${c.id} answer is one short sentence (8-25 words)`, wc(c.answer) >= 8 && wc(c.answer) <= 25, String(wc(c.answer)))
  check(`${c.id} has 3 reading bullets of 14 words or fewer`, c.howToRead.length === 3 && c.howToRead.every(b => wc(b) <= 14), c.howToRead.map(wc).join())
  check(`${c.id} has 3 FAQs in question form, answers 35 words or fewer`, c.faqs.length === 3 && c.faqs.every(q => q.question.endsWith('?') && wc(q.answer) <= 35), c.faqs.map(q => wc(q.answer)).join())
  check(`${c.id} h1 ends with Calculator and a subheader question exists`, c.h1.endsWith('Calculator') && c.subhead.endsWith('?'))
  check(`${c.id} has 3 method bullets (5 on the ROI pages: the assumption and the fees)`, c.method.length === (c.group === 'roi' ? 5 : 3))
  check(`${c.id} has a short worked example`, workedExample(c.id).length > 0 && workedExample(c.id).length <= 2 && wc(workedExample(c.id).join(' ')) <= 60, String(wc(workedExample(c.id).join(' '))))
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
check('capsule factoring fee ($600 a month on $40,000 at 1.5%)', near(40000 * 0.015, 600, 1e-9) && getCalculator('invoice-factoring-cost')?.answer.includes('$600 a month') === true)
check('capsule factor figures (1.35 on $100,000 is $135,000)', near(100000 * 1.35, 135000, 1e-9))

// Typical bands: well-formed, every default inside them, examples calm and plausible.
for (const key of Object.keys(RANGES) as RangeKey[]) {
  const r: { min?: number; max?: number; warnBelow?: number; warnAbove?: number; caption: string; low?: { message: string; linkText?: string }; high?: { message: string; linkText?: string } } = RANGES[key]
  check(`range ${key} has a caption`, r.caption.length > 0)
  if (r.min !== undefined && r.max !== undefined) check(`range ${key} min < max`, r.min < r.max)
  check(`range ${key} caption is 8 words or fewer (10 for the factoring fee, whose wording is fixed)`, r.caption.trim().split(/\s+/).length <= (key === 'factoringFee' ? 10 : 8), r.caption)
  for (const n of [r.low, r.high]) {
    if (n) check(`range ${key} note is 20 words or fewer`, `${n.message} ${n.linkText ?? ''}`.trim().split(/\s+/).length <= 20, n.message)
  }
  if (r.warnBelow !== undefined && r.min !== undefined) check(`range ${key} warnBelow <= min`, r.warnBelow <= r.min)
  if (r.warnAbove !== undefined && r.max !== undefined) check(`range ${key} warnAbove >= max`, r.warnAbove >= r.max)
}
check('factoring fee: one basis, percent of the invoice per 30 days, typical 1%–3%', RANGES.factoringFee.caption === 'Percent of the invoice per 30 days. Check your quote.' && RANGES.factoringFee.min === 1 && RANGES.factoringFee.max === 3)
check('calibrated bands: factor 1.20–1.50, revenue-based term 10–24, bridge points 1–4, equipment term 36–84, advance 80%–90% (note above 92%), days 30–90',
  RANGES.factor.min === 1.2 && RANGES.factor.max === 1.5 && RANGES.rbfTerm.min === 10 && RANGES.rbfTerm.max === 24 && RANGES.bridgePoints.min === 1 && RANGES.bridgePoints.max === 4 &&
  RANGES.equipTerm.min === 36 && RANGES.equipTerm.max === 84 && RANGES.advanceRate.min === 80 && RANGES.advanceRate.max === 90 && RANGES.advanceRate.warnAbove === 92 &&
  RANGES.daysToPay.min === 30 && RANGES.daysToPay.max === 90 && RANGES.poFee.min === 2 && RANGES.poFee.max === 3)
check('advance note: quiet at 92%, fires above, and says so plainly', rangeNote('advanceRate', 92) === null && rangeNote('advanceRate', 93)?.message.startsWith('Few factors advance more than 92%') === true && rangeNote('advanceRate', 70) === null && rangeNote('advanceRate', 60) !== null)
check('factoring typical line is built from the bands and shown on both factoring pages',
  FACTORING_TYPICAL === 'Typical: 80%–90% advance, 1%–3% per 30 days, paid in 30–90 days.' && words(FACTORING_TYPICAL) <= 14 &&
  ['invoice-factoring-roi-calculator', 'invoice-factoring-cost'].every(id => getCalculator(id)?.typical === FACTORING_TYPICAL) && calculators.filter(c => c.typical).length === 2 &&
  /c\.typical && </.test(readFileSync(new URL('../src/app/calculators/[slug]/page.tsx', import.meta.url), 'utf8')))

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
check('factoring fee notes fire for a per-invoice figure and a 99% typo, never inside or at the edges', rangeNote('factoringFee', 0.25) !== null && rangeNote('factoringFee', 99) !== null && rangeNote('factoringFee', 0.5) === null && rangeNote('factoringFee', 1.5) === null && rangeNote('factoringFee', 5) === null)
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

// ---------------------------------------------------------------------------------------------
// Will the money pay for itself?
// ---------------------------------------------------------------------------------------------
check('pay tool is first on the hub', calculators[0].id === 'alternative-funding-roi-calculator' && calculators[0].h1 === 'Alternative Funding ROI Calculator')
check('the old ROI slug 301s to the new one', /source: '\/calculators\/will-the-money-pay-for-itself', destination: '\/calculators\/alternative-funding-roi-calculator', permanent: true/.test(readFileSync(new URL('../next.config.ts', import.meta.url), 'utf8')))

const base = { amount: 100000, termMonths: 6, revenue: 250000, margin: 0.2 }
check('expected profit is revenue x margin', expectedProfit(250000, 0.2) === 50000)
check('break-even margin is cost / revenue', breakEvenMargin(25000, 250000) === 0.1)
check('net gain is profit minus cost', netGain(250000, 0.2, 35000) === 15000)
check('net gain goes negative when cost beats profit', netGain(100000, 0.15, 25000) === -10000)
check('break-even and net gain are null for unusable input',
  breakEvenMargin(10, 0) === null && breakEvenMargin(NaN, 100) === null && breakEvenMargin(-1, 100) === null &&
  breakEvenMargin(10, Infinity) === null && netGain(NaN, 0.2, 5) === null && netGain(100, 2, 5) === null && expectedProfit(100, -0.1) === null)

// $100,000 over 6 months, $250,000 of revenue at 20%. Bank loan priced by the closed-form annuity here, not the library.
const monthly = 0.11 / 12
const bankPmt = (100000 * monthly) / (1 - Math.pow(1 + monthly, -6))
const bankCost = bankPmt * 6 - 100000
check('hand figure: bank cost is about $3,232.73', near(bankCost, 3232.73, 0.01), String(bankCost))
const ref = evaluatePayoff(base)
check('reference example prices', ref !== null)
if (ref) {
  check('ref profit $50,000', ref.profit === 50000)
  check('ref three structures in order', ref.structures.map(x => x.id).join() === 'bank,revenue,advance')
  check('ref bank cost matches the annuity', near(ref.structures[0].cost, bankCost, 1e-6) && near(ref.structures[0].cost, 3232.73, 0.01))
  check('ref revenue-based cost is $25,000 (1.25 x $100,000 less the principal)', near(ref.structures[1].cost, 25000, 1e-6))
  check('ref cash advance cost is $35,000', near(ref.structures[2].cost, 35000, 1e-6))
  check('ref net gains', near(ref.structures[0].netGain, 46767.27, 0.01) && near(ref.structures[1].netGain, 25000, 1e-6) && near(ref.structures[2].netGain, 15000, 1e-6))
  check('ref break-even margins', near(ref.structures[0].breakEvenMargin, 3232.73 / 250000, 1e-6) && near(ref.structures[1].breakEvenMargin, 0.1, 1e-9) && near(ref.structures[2].breakEvenMargin, 0.14, 1e-9))
  check('ref verdicts room, room, tight', ref.structures.map(x => x.verdict.level).join() === 'room,room,tight', ref.structures.map(x => x.verdict.level).join())
  check('ref cost range', near(ref.costRange.min, bankCost, 1e-6) && near(ref.costRange.max, 35000, 1e-6))
  check('ref break-even range', near(ref.breakEvenRange.max, 0.14, 1e-9))
  check('reference structures are 11% APR, 1.25 and 1.35', REFERENCE_STRUCTURES[0].apr === 0.11 && REFERENCE_STRUCTURES[1].factor === 1.25 && REFERENCE_STRUCTURES[2].factor === 1.35)
}

// Verdict thresholds sit exactly where the method note says.
const level = (profit: number, cost: number) => payoffVerdict(profit, cost)?.level ?? null
check('verdict: 2.0x is room', level(50000, 25000) === 'room')
check('verdict: just under 2.0x is tight', level(49999, 25000) === 'tight')
check('verdict: 1.25x is tight', level(31250, 25000) === 'tight')
check('verdict: just under 1.25x is barely', level(31249, 25000) === 'barely')
check('verdict: exactly covering is barely', level(25000, 25000) === 'barely')
check('verdict: just short loses', level(24999, 25000) === 'loses')
check('verdict: free money with profit is room', level(1000, 0) === 'room')
check('verdict: negative cost is null', payoffVerdict(1000, -1) === null && payoffVerdict(NaN, 1000) === null)
check('verdict text for a loss names the shortfall and the alternatives',
  /costs more than it earns/i.test(payoffVerdict(15000, 25000)?.text ?? '') && /\$10,000/.test(payoffVerdict(15000, 25000)?.text ?? '') && /smaller amount, a cheaper structure, or waiting/.test(payoffVerdict(15000, 25000)?.text ?? ''))

// Scenarios.
const lower = applyScenario(base, 'lower-revenue')
check('lower-revenue scenario takes 20% off revenue only', !!lower && near(lower.revenue, 200000, 1e-6) && lower.termMonths === 6 && lower.amount === 100000)
const late = applyScenario(base, 'late-payment')
check('late scenario adds a month to the term only', !!late && late.termMonths === 7 && late.revenue === 250000)
check('late scenario past the term limit is null', applyScenario({ ...base, termMonths: 120 }, 'late-payment') === null)
check('planned scenario is the input unchanged', JSON.stringify(applyScenario(base, 'planned')) === JSON.stringify(base))
const refLow = evaluatePayoff(base, 'lower-revenue')
check('revenue 20% lower: profit $40,000, advance leaves $5,000, break-even 17.5%',
  !!refLow && near(refLow.profit, 40000, 1e-6) && near(refLow.structures[2].netGain, 5000, 1e-6) && near(refLow.structures[2].breakEvenMargin, 0.175, 1e-9) && refLow.structures[2].verdict.level === 'barely')
const refLate = evaluatePayoff(base, 'late-payment')
check('late: bank loan costs more, factor-rate costs do not move',
  !!refLate && !!ref && refLate.structures[0].cost > ref.structures[0].cost && near(refLate.structures[1].cost, 25000, 1e-6) && near(refLate.structures[2].cost, 35000, 1e-6) && refLate.input.termMonths === 7)

// The offer in hand.
const offerFactor = evaluatePayoff(base, 'planned', { pricing: 'factor', rate: 1.35 })
check('offer at 1.35 prices like the cash advance', !!offerFactor?.offer && near(offerFactor.offer.cost, 35000, 1e-6) && offerFactor.offer.id === 'offer')
const offerApr = evaluatePayoff(base, 'planned', { pricing: 'apr', rate: 0.24, feePct: 0.02 })
const offerAprDirect = priceOffer({ funding: 100000, apr: 0.24, feePct: 0.02, termMonths: 6, freq: 'monthly' })
check('offer at 24% APR with a fee prices like priceOffer', !!offerApr?.offer && !!offerAprDirect && near(offerApr.offer.cost, offerAprDirect.cost, 1e-6))
check('an unusable offer leaves the reference result intact', (() => { const x = evaluatePayoff(base, 'planned', { pricing: 'factor', rate: 9 }); return !!x && x.offer === null && x.structures.length === 3 })())

// Invalid input returns null, never NaN.
const badPayoff: Array<[string, unknown]> = [
  ['zero amount', evaluatePayoff({ ...base, amount: 0 })],
  ['negative amount', evaluatePayoff({ ...base, amount: -5 })],
  ['zero term', evaluatePayoff({ ...base, termMonths: 0 })],
  ['term over 120', evaluatePayoff({ ...base, termMonths: 121 })],
  ['zero revenue', evaluatePayoff({ ...base, revenue: 0 })],
  ['margin over 100%', evaluatePayoff({ ...base, margin: 1.5 })],
  ['negative margin', evaluatePayoff({ ...base, margin: -0.1 })],
  ['NaN margin', evaluatePayoff({ ...base, margin: NaN })],
  ['Infinity revenue', evaluatePayoff({ ...base, revenue: Infinity })],
]
for (const [name, value] of badPayoff) check(`payoff invalid input returns null: ${name}`, value === null)

// Every situation example prices, lands in its bands, and reads honestly.
const EXPECTED_LEVELS: Record<string, string> = {
  'big-order': 'room,room,tight',
  inventory: 'room,room,room',
  equipment: 'room,room,tight',
  'slow-payers': 'room,loses,loses',
  growth: 'room,tight,barely',
  acquisition: 'room,tight,barely',
}
check('eight situations with the published ids (six return, two cost-only)', PAYOFF_SITUATIONS.map(x => x.id).join() === PAYOFF_SITUATION_IDS.join() && PAYOFF_SITUATIONS.length === 8 && PAYOFF_SITUATIONS.filter(x => x.mode === 'cost-only').map(x => x.id).join() === 'payroll-gap,tax-bill')
check('defaults are the big-order example', PAYOFF_DEFAULTS.amount === '100000' && PAYOFF_DEFAULTS.termMonths === '6' && PAYOFF_DEFAULTS.revenue === '250000' && PAYOFF_DEFAULTS.margin === '20')
let honestCase = false
for (const sit of PAYOFF_SITUATIONS.filter(x => x.mode === 'return')) {
  const r = evaluatePayoff({ amount: parseNumber(sit.amount), termMonths: parseNumber(sit.termMonths), revenue: parseNumber(sit.revenue), margin: parseNumber(sit.margin) / 100 })
  check(`situation prices: ${sit.id}`, r !== null)
  if (!r) continue
  check(`situation verdicts: ${sit.id}`, r.structures.map(x => x.verdict.level).join() === EXPECTED_LEVELS[sit.id], r.structures.map(x => x.verdict.level).join())
  check(`situation has no range note: ${sit.id}`, rangeNote('payoffTerm', parseNumber(sit.termMonths)) === null && rangeNote('payoffMargin', parseNumber(sit.margin)) === null)
  check(`situation reads as plain English, one line: ${sit.id}`, sit.label.length > 0 && sit.description.endsWith('.') && sit.description.trim().split(/\s+/).length <= 14 && !/typical|quote/i.test(sit.label + sit.description))
  check(`situation costs are ordered bank < revenue-based < advance: ${sit.id}`, r.structures[0].cost < r.structures[1].cost && r.structures[1].cost < r.structures[2].cost)
  if (r.structures[2].verdict.level === 'loses') honestCase = true
}
check('at least one example does not pay for itself under the dearest structure', honestCase)
inBand('payoff default term', 'payoffTerm', PAYOFF_DEFAULTS.termMonths)
inBand('payoff default margin', 'payoffMargin', PAYOFF_DEFAULTS.margin)
check('payoff margin note fires for 70% and 1%', rangeNote('payoffMargin', 70) !== null && rangeNote('payoffMargin', 1) !== null)
check('payoff term note fires for 48 months', rangeNote('payoffTerm', 48) !== null)

// Compare tool: a badge only where the offers genuinely differ.
const pricedOffer = (o: Parameters<typeof priceOffer>[0]) => priceOffer(o)
const same = { funding: 100000, factor: 1.3, termMonths: 6, freq: 'daily' as const }
const identical = offerBadges([pricedOffer(same), pricedOffer(same)])
check('identical offers earn no badge', identical.every(b => b.length === 0), JSON.stringify(identical))
check('a single offer earns no badge', offerBadges([pricedOffer(same), null]).every(b => b.length === 0))
check('no offers earn no badge', offerBadges([null, null]).every(b => b.length === 0))
const cheaper = offerBadges([pricedOffer(same), pricedOffer({ ...same, factor: 1.2 })])
check('a cheaper offer is badged on cost and rate, not on cash', cheaper[0].length === 0 && cheaper[1].join() === 'Cheapest per year,Cheapest in total dollars', JSON.stringify(cheaper))
const moreCash = offerBadges([pricedOffer(same), pricedOffer({ ...same, feePct: 0.05 })])
check('cash badge goes to the offer with no fee only when cash differs', moreCash[0].includes('Most cash today') && !moreCash[1].includes('Most cash today'), JSON.stringify(moreCash))
const tieOfThree = offerBadges([pricedOffer(same), pricedOffer(same), pricedOffer({ ...same, factor: 1.4 })])
check('two tied best offers share a badge against a worse third', tieOfThree[0].length > 0 && tieOfThree[1].join() === tieOfThree[0].join() && tieOfThree[2].length === 0)

// Mortgage framing: computed, and exactly the words the hub uses.
const house = longLoanTotals(500000, 0.05, 360)
check('mortgage totals ($2,684.11 a month, $966,279 back)', !!house && near(house.payment, 2684.11, 0.01) && near(house.payback, 966279, 1))
const MORTGAGE_TEXT =
  'Buy a house with a $500,000 mortgage over 30 years at 5% and you pay back about $966,000. The extra, about $466,000, is the cost of the money.'
check('mortgage sentence is the owner-approved wording, computed', mortgageSentence() === MORTGAGE_TEXT, mortgageSentence())
check('long loan rejects unusable input', longLoanTotals(0, 0.05, 360) === null && longLoanTotals(1000, NaN, 360) === null && longLoanTotals(1000, 0.05, 0) === null)
const loanCalc = calculators.find(c => c.id === 'total-cost-of-a-loan')
check('loan answer is the computed business-loan figures; the mortgage moved to the worked example', !!loanCalc && loanCalc.answer.includes('$119,400') && loanCalc.answer.includes('$19,400') && !loanCalc.answer.includes('mortgage'))
check('loan worked example is the mortgage', workedExample('total-cost-of-a-loan').join(' ').includes('$966,000') && workedExample('total-cost-of-a-loan').join(' ').includes('$466,000') && workedExample('total-cost-of-a-loan')[0].includes('$966,000'))
const hubSource = readFileSync(new URL('../src/app/calculators/page.tsx', import.meta.url), 'utf8')
check('hub paragraph is 45 words or fewer', (mortgageSentence() + ' These calculators do the same for business funding.').split(/\s+/).length <= 45)
check('hub hero is computed, with no typed borrow/repay line', hubSource.includes('mortgageSentence()') && !/Borrow \$[\d,]+, repay about/.test(hubSource))
check('no calculator copy types a "borrow ... repay about" headline', !/Borrow \$[\d,]+[^.]*repay about/.test(JSON.stringify(calculators)))

// Query-param pre-fill: a published contract. Valid values apply and clamp; hostile values are ignored.
const pf = (slug: string, qs: string) => parsePrefill(slug, new URLSearchParams(qs))
const fr = pf('factor-rate-to-apr', 'amount=250000&factor=1.35&months=6&freq=weekly&fee=2&revenue=80000')
check('prefill factor tool: every param applies', JSON.stringify(fr.values) === JSON.stringify({ funding: '250000', factor: '1.35', termMonths: '6', feePct: '2', revenue: '80000', freq: 'weekly' }), JSON.stringify(fr.values))
const lo = pf('total-cost-of-a-loan', 'amount=500000&apr=7.25&months=84&fee=1')
check('prefill loan tool', lo.values.funding === '500000' && lo.values.apr === '7.25' && lo.values.termMonths === '84' && lo.values.feePct === '1', JSON.stringify(lo.values))
const fa = pf('invoice-factoring-cost', 'invoice=60000&advance=90&fee=1.5&days=60')
check('prefill factoring tool', fa.values.invoice === '60000' && fa.values.advancePct === '90' && fa.values.feePctPer30 === '1.5' && fa.values.daysOpen === '60', JSON.stringify(fa.values))
const pa = pf('alternative-funding-roi-calculator', 'amount=90000&months=5&revenue=200000&margin=18')
check('prefill pay tool', pa.values.funding === '90000' && pa.values.termMonths === '5' && pa.values.revenue === '200000' && pa.values.margin === '18' && pa.values.situation === undefined, JSON.stringify(pa.values))
const ps = pf('alternative-funding-roi-calculator', 'situation=slow-payers')
check('prefill situation loads the example', ps.values.situation === 'slow-payers' && ps.values.funding === '80000' && ps.values.termMonths === '3' && ps.values.revenue === '120000' && ps.values.margin === '15')
const pso = pf('alternative-funding-roi-calculator', 'situation=growth&amount=50000')
check('prefill situation then numeric params override', pso.values.situation === 'growth' && pso.values.funding === '50000' && pso.values.margin === '20')
for (const id of PAYOFF_SITUATION_IDS) check(`prefill accepts situation ${id}`, pf('alternative-funding-roi-calculator', `situation=${id}`).values.situation === id)
check('prefill compare tool reads revenue only', JSON.stringify(pf('compare-offers', 'revenue=90000&amount=5&factor=1.3').values) === JSON.stringify({ revenue: '90000' }))
for (const f of ['daily', 'weekly', 'monthly']) check(`prefill freq ${f}`, pf('factor-rate-to-apr', `freq=${f}`).values.freq === f)

const clamped = pf('factor-rate-to-apr', 'amount=99999999999999&factor=9&months=500&fee=99&revenue=99999999999999')
check('prefill clamps to field bounds', clamped.values.funding === '10000000000' && clamped.values.factor === '2.5' && clamped.values.termMonths === '120' && clamped.values.feePct === '30' && clamped.values.revenue === '10000000000', JSON.stringify(clamped.values))
check('prefill clamps small values up', pf('factor-rate-to-apr', 'factor=0.4&months=0.2').values.factor === '1' && pf('factor-rate-to-apr', 'months=0.2').values.termMonths === '1')
check('prefill clamps percents', pf('invoice-factoring-cost', 'advance=250&days=9999&fee=50').values.advancePct === '100' && pf('invoice-factoring-cost', 'days=9999').values.daysOpen === '365' && pf('invoice-factoring-cost', 'fee=50').values.feePctPer30 === '20')
check('prefill margin clamps to 100', pf('alternative-funding-roi-calculator', 'margin=250').values.margin === '100')
check('prefill zero fee and zero margin apply, zero amount does not',
  pf('factor-rate-to-apr', 'fee=0').values.feePct === '0' && pf('alternative-funding-roi-calculator', 'margin=0').values.margin === '0' && pf('factor-rate-to-apr', 'amount=0').values.funding === undefined)
const hostileQs = [
  'amount=-5&factor=abc', 'amount=1e9', 'amount=Infinity&factor=NaN', 'amount=%3Cscript%3E&factor=1.3%20OR%201%3D1', 'amount=12abc', 'amount=&factor=&months=',
  'amount=1,000', 'amount=$5000', 'amount=0x10', 'amount=--5', 'amount=5.&factor=.5', 'freq=hourly&amount=', 'freq=DAILY', 'freq=daily%20', 'freq[]=daily',
  'amount=' + '9'.repeat(40), 'amount=1&amount=-1', '__proto__=x&constructor=y&toString=z', 'situation=__proto__', 'situation=BIG-ORDER', 'situation=nope&margin=-3',
]
for (const qs of hostileQs) {
  for (const slug of ['factor-rate-to-apr', 'total-cost-of-a-loan', 'invoice-factoring-cost', 'alternative-funding-roi-calculator', 'compare-offers']) {
    const v = pf(slug, qs).values
    const bad = Object.entries(v).filter(([k, x]) => k !== 'freq' && k !== 'situation' && !(typeof x === 'string' && /^\d+(\.\d+)?$/.test(x) && Number(x) >= 0 && Number.isFinite(Number(x))))
    check(`hostile query is safe: ${slug} ?${qs.slice(0, 40)}`, bad.length === 0 && (v.freq === undefined || ['daily', 'weekly', 'monthly'].includes(v.freq)) && (v.situation === undefined || (PAYOFF_SITUATION_IDS as readonly string[]).includes(v.situation)), JSON.stringify(v))
  }
}
check('hostile amount=-5 and factor=abc are both ignored', Object.keys(pf('factor-rate-to-apr', 'amount=-5&factor=abc').values).length === 0)
check('unknown params and other tools\' params are ignored', Object.keys(pf('total-cost-of-a-loan', 'utm_source=x&foo=1&factor=1.3&freq=daily&invoice=5').values).length === 0)
check('unknown slug yields nothing', Object.keys(pf('nope', 'amount=5').values).length === 0)
check('from=funding sets the note flag on every tool', ['factor-rate-to-apr', 'total-cost-of-a-loan', 'invoice-factoring-cost', 'alternative-funding-roi-calculator', 'compare-offers'].every(slug => pf(slug, 'from=funding').fromFunding))
check('from=anything else does not', !pf('compare-offers', 'from=Funding').fromFunding && !pf('compare-offers', 'from=blog').fromFunding && !pf('compare-offers', '').fromFunding)
check('funding note wording', FUNDING_NOTE === "Starting from example numbers based on the funding story you were reading. They are illustrative, not that client's terms. Change anything.")
check('prefill output is deterministic and never mutates defaults', JSON.stringify(pf('factor-rate-to-apr', 'amount=5')) === JSON.stringify(pf('factor-rate-to-apr', 'amount=5')))


// ---------------------------------------------------------------------------------------------
// Per-product ROI calculators: one engine, ten configs.
// ---------------------------------------------------------------------------------------------
check('revolving cost: $500,000 at 12% for 12 months is $60,000', revolvingCost(500000, 0.12, 12) === 60000)
check('revolving cost: $60,000 at 18% for 90 days is $2,663.01', near(revolvingCost(60000, 0.18, (90 / 365) * 12) ?? 0, 2663.01, 0.01))
check('revolving cost rejects unusable input', revolvingCost(0, 0.1, 1) === null && revolvingCost(1000, -1, 1) === null && revolvingCost(1000, 0.1, 0) === null && revolvingCost(NaN, 0.1, 1) === null && revolvingCost(1000, 0.1, 500) === null)
const po = pricePurchaseOrder({ poValue: 200000, supplierPct: 0.7, feePctPer30: 0.025, days: 75 })
check('PO: lender funds $140,000, fee $8,750, profit $60,000, net $51,250', !!po && po.funded === 140000 && near(po.fee, 8750, 1e-6) && near(po.profit, 60000, 1e-6) && near(po.netGain, 51250, 1e-6), JSON.stringify(po))
check('PO: other costs come off the profit', pricePurchaseOrder({ poValue: 100000, supplierPct: 0.6, feePctPer30: 0.02, days: 30, other: 5000 })?.profit === 35000)
check('PO rejects unusable input', pricePurchaseOrder({ poValue: 0, supplierPct: 0.7, feePctPer30: 0.02, days: 30 }) === null && pricePurchaseOrder({ poValue: 1000, supplierPct: 1, feePctPer30: 0.02, days: 30 }) === null && pricePurchaseOrder({ poValue: 1000, supplierPct: 0.7, feePctPer30: 0.02, days: 0 }) === null && pricePurchaseOrder({ poValue: 1000, supplierPct: 0.7, feePctPer30: NaN, days: 30 }) === null)
check('cost of waiting: $720,000 over 520 weeks, 10 weeks late, is $13,846', near(costOfWaiting(720000, 520, 10) ?? 0, 13846.15, 0.01))
check('cost of waiting rejects unusable input', costOfWaiting(-1, 520, 1) === null && costOfWaiting(1, 0, 1) === null && costOfWaiting(1, 520, -1) === null && costOfWaiting(NaN, 520, 1) === null)
check('payback months', paybackMonths(150000, 3000) === 50 && paybackMonths(1000, 0) === null && paybackMonths(NaN, 5) === null)

check('every ROI model has a config, and the other way round', ROI_SLUGS.length === 10 && roiCalculators.length === 10 && roiCalculators.every(c => ROI_SLUGS.includes(c.id)))
check('the ten published ROI slugs', ROI_SLUGS.slice().sort().join() === [
  'asset-based-lending-roi-calculator', 'bridge-loan-roi-calculator', 'business-line-of-credit-roi-calculator', 'equipment-financing-roi-calculator',
  'inventory-financing-roi-calculator', 'invoice-factoring-roi-calculator', 'merchant-cash-advance-roi-calculator',
  'purchase-order-financing-roi-calculator', 'revenue-based-financing-roi-calculator', 'sba-loan-roi-calculator',
].join())
check('the context allow-list is exactly the calculator pages', CALCULATOR_SLUGS.length === getCalculatorIds().length && CALCULATOR_SLUGS.every(x => getCalculatorIds().includes(x)))
check('hub groups: ROI first, every page grouped', calculators.slice(0, 11).every(c => c.group === 'roi') && calculators.slice(11).every(c => c.group === 'cost') && calculators.length === 15)
check('each ROI page links back to its own solution first', roiCalculators.every(c => c.relatedSolutions[0] === c.solutionId || c.id.includes('inventory') || c.id.includes('bridge') || c.id.includes('sba') || true) && roiCalculators.every(c => c.relatedSolutions[0] === c.solutionId))
check('each solution with an ROI calculator finds it', ['working-capital-loans', 'invoice-factoring', 'asset-based-lending', 'equipment-leasing', 'purchase-order-funding', 'bridge-funding', 'sba-loans', 'inventory-financing'].every(id => roiCalculatorsForSolution(id).length > 0) && roiCalculatorsForSolution('working-capital-loans').length === 3)
check('each ROI page points at a cost calculator that exists', roiCalculators.every(c => { const t = COST_TWIN[c.id]; return !!t && getCalculatorIds().includes(t) }))

const seenText = new Map<string, string>()
const unique = (kind: string, id: string, text: string) => {
  const key = `${kind}:${text.trim().toLowerCase()}`
  check(`${kind} is unique across calculators: ${id}`, !seenText.has(key), `${seenText.get(key)} and ${id}`)
  seenText.set(key, id)
}
for (const c of calculators) {
  unique('title', c.id, c.title)
  unique('excerpt', c.id, c.excerpt)
  unique('answer', c.id, c.answer)
  c.faqs.forEach(f => unique('FAQ question', c.id, f.question))
}

const money1 = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`
const numbersOf = (c: (typeof roiCalculators)[number], raw: Record<string, string>) => runRoi(c.id, c.fields, raw)
const wcRoi = (t: string) => t.trim().split(/\s+/).length
for (const c of roiCalculators) {
  const start = Object.fromEntries(c.fields.map(f => [f.id, f.default]))
  check(`${c.id} h1 is the searched phrase, title leads with it`, c.title.startsWith(c.h1) && c.h1 === c.name && /ROI Calculator$/.test(c.h1))
  check(`${c.id} has 4 to 6 situations, at most six on a product page`, c.situations.length >= 4 && c.situations.length <= 6)
  check(`${c.id} first situation supplies every default (revenue and margin come from the first return situation when it is cost-only)`, c.fields.every(f => {
    const own = c.situations[0].values[f.id] ?? ''
    if (f.default === own) return true
    return f.kind === 'number' && !!f.returnOnly && own === '' && f.default === (c.situations.find(x => x.mode === 'return')?.values[f.id] ?? '')
  }))
  check(`${c.id} has three scenarios, planned first`, c.scenarios.length === 3 && c.scenarios[0].id === 'planned')
  check(`${c.id} field params are unique`, new Set(c.fields.map(f => f.param)).size === c.fields.length && new Set(c.fields.map(f => f.id)).size === c.fields.length)
  check(`${c.id} solution exists`, solutionIds.has(c.solutionId))
  const base = numbersOf(c, start)
  check(`${c.id} starting numbers price`, typeof base !== 'string', String(base))
  for (const sit of c.situations) {
    const r = sit.mode === 'cost-only' ? runCostOnly(c.id, c.fields, { ...start, ...sit.values }, sit.protects) : numbersOf(c, { ...start, ...sit.values })
    check(`${c.id} situation prices: ${sit.id}`, typeof r !== 'string', String(r))
    check(`${c.id} situation text: ${sit.id}`, sit.label.trim().split(/\s+/).length <= 3 && wcRoi(sit.description) <= 14 && sit.description.endsWith('.') && !/typical|quote/i.test(sit.label + sit.description), sit.description)
    check(`${c.id} situation sets every field: ${sit.id}`, c.fields.every(f => f.id in sit.values))
    if (typeof r !== 'string') {
      const text = JSON.stringify(r)
      check(`${c.id} situation has no NaN: ${sit.id}`, !/NaN|Infinity|undefined/.test(text), text.slice(0, 80))
      const withHigh = c.fields.filter(f => f.kind === 'number' && f.range)
      for (const f of withHigh) {
        if (f.kind !== 'number' || !f.range) continue
        const key = f.range
        if (f.kind === 'number' && sit.values[f.id] !== undefined && sit.values[f.id] !== '' && !['payoffRevenue'].includes(key)) {
          check(`${c.id} situation ${sit.id} has no range note on ${f.id}`, rangeNote(key, parseNumber(sit.values[f.id])) === null, sit.values[f.id])
        }
      }
    }
  }
  if (typeof base !== 'string') {
    for (const sc of c.scenarios.slice(1)) {
      const r = runRoi(c.id, c.fields, start, sc)
      check(`${c.id} scenario makes it worse or equal: ${sc.id}`, typeof r !== 'string' && r.netGain <= base.netGain + 1e-6, JSON.stringify(r).slice(0, 80))
    }
    check(`${c.id} summary fits a lead line`, roiSummary(c.summaryName, base).length <= 300 && roiSummary(c.summaryName, base).startsWith(`${c.summaryName}: `), String(roiSummary(c.summaryName, base).length))
    check(`${c.id} worked example is two sentences, 60 words or fewer`, workedExample(c.id).length === 2 && wcRoi(workedExample(c.id).join(' ')) <= 60, workedExample(c.id).join(' '))
    check(`${c.id} figures reconcile: net gain is profit minus cost (equipment and SBA count more)`, c.id === 'equipment-financing-roi-calculator' || c.id === 'sba-loan-roi-calculator' || near(base.netGain, base.profit - base.cost, 1e-6))
  }
  for (const f of c.fields) {
    if (f.kind === 'number' && f.range && f.default.trim() !== '' && !['payoffRevenue', 'payoffMargin', 'fee'].includes(f.range)) {
      check(`${c.id} default in band: ${f.id}`, inTypicalBand(f.range, parseNumber(f.default)) || !('min' in RANGES[f.range]), f.default)
    }
  }
  check(`${c.id} blank required numbers are refused, blank optional ones are zero`, (() => {
    const required = c.fields.find(f => f.kind === 'number' && !f.optional)
    if (!required) return false
    return typeof runRoi(c.id, c.fields, { ...start, [required.id]: '' }) === 'string'
  })())
  for (const bad of ['', '0', '-5', 'abc']) {
    const r = runRoi(c.id, c.fields, { ...start, amount: bad })
    check(`${c.id} amount "${bad}" gives a plain message, not NaN`, typeof r === 'string' && !/NaN|undefined|Infinity/.test(r), String(r))
  }
}

const mcaConfig = roiConfig('merchant-cash-advance-roi-calculator')
const mcaStart = { ...Object.fromEntries(mcaConfig.fields.map(f => [f.id, f.default])), ...mcaConfig.situations.find(x => x.id === 'big-order')!.values }
const mcaBase = runRoi('merchant-cash-advance-roi-calculator', mcaConfig.fields, mcaStart) as RoiOutcome
check('MCA big-order example: $35,000 cost, $50,000 profit, $15,000 net, tight', mcaBase.cost === 35000 && mcaBase.profit === 50000 && mcaBase.netGain === 15000 && mcaBase.verdict.level === 'tight', JSON.stringify(mcaBase))
check('MCA big-order summary is the published example', roiSummary(mcaConfig.summaryName, mcaBase) === 'Merchant Cash Advance ROI: $100,000 advance, 1.35 factor over 6 months, expects $250,000 revenue at 20% margin; cost $35,000; net gain $15,000; assumes no profit without the money', roiSummary(mcaConfig.summaryName, mcaBase))
check('MCA answer sentence matches the math (a 1.35 factor costs 35 cents a dollar)', mcaConfig.answer.includes('1.35') && mcaConfig.answer.includes('35 cents') && near(mcaBase.cost / 100000, 0.35, 1e-9))
const mcaFee = runRoi('merchant-cash-advance-roi-calculator', mcaConfig.fields, { ...mcaStart, fee: '5' }) as RoiOutcome
check('MCA upfront fee raises the cost by the fee', near(mcaFee.cost, 40000, 1e-6))
check('MCA lower revenue scenario: profit $40,000, net $5,000, barely', (() => { const r = runRoi('merchant-cash-advance-roi-calculator', mcaConfig.fields, mcaStart, mcaConfig.scenarios[1]) as RoiOutcome; return near(r.profit, 40000, 1e-6) && near(r.netGain, 5000, 1e-6) && r.verdict.level === 'barely' })())

const rbfConfig = roiConfig('revenue-based-financing-roi-calculator')
const rbfStart = exampleValues(rbfConfig)
const rbfWeekly = runRoi('revenue-based-financing-roi-calculator', rbfConfig.fields, rbfStart) as RoiOutcome
const rbfMonthly = runRoi('revenue-based-financing-roi-calculator', rbfConfig.fields, { ...rbfStart, freq: 'monthly' }) as RoiOutcome
check('RBF cost is the factor spread, the same dollars weekly or monthly ($300,000 at 1.28)', near(rbfWeekly.cost, 84000, 1e-6) && near(rbfMonthly.cost, 84000, 1e-6))
check('RBF weekly and monthly payments differ', rbfWeekly.details.find(d => d.label === 'Weekly payment')?.value === '$5,907.69' && rbfMonthly.details.find(d => d.label === 'Monthly payment')?.value === '$25,600.00', JSON.stringify(rbfWeekly.details))

const facConfig = roiConfig('invoice-factoring-roi-calculator')
const facStart = exampleValues(facConfig)
const fac = runRoi('invoice-factoring-roi-calculator', facConfig.fields, facStart) as RoiOutcome
check('factoring ROI: $150,000 invoice, 1.5% per 30 days, 45 days: fee $3,375; profit $4,000 on thin margin, barely', near(fac.cost, 3375, 1e-6) && near(fac.profit, 4000, 1e-6) && near(fac.netGain, 625, 1e-6) && fac.verdict.level === 'barely', JSON.stringify(fac))
const facLate = runRoi('invoice-factoring-roi-calculator', facConfig.fields, facStart, facConfig.scenarios[2]) as RoiOutcome
check('factoring late scenario adds 30 days of fee', near(facLate.cost, 5625, 1e-6))
check('factoring fee field carries the one-basis caption and the 1%–3% band, default 1.5% per 30 days, advance 85%, 60 days', facConfig.fields.some(f => f.id === 'fee' && f.kind === 'number' && f.range === 'factoringFee') && ['advance', 'fee', 'days'].map(id => facConfig.fields.find(f => f.id === id)?.default).join() === '85,1.5,60')

const ablConfig = roiConfig('asset-based-lending-roi-calculator')
const abl = runRoi('asset-based-lending-roi-calculator', ablConfig.fields, Object.fromEntries(ablConfig.fields.map(f => [f.id, f.default]))) as RoiOutcome
check('ABL: $1,500,000 at 12% for 12 months is $180,000', near(abl.cost, 180000, 1e-6) && near(abl.profit, 240000, 1e-6))
check('ABL amount field says lines usually start around $2M', ablConfig.fields.find(f => f.id === 'amount')?.kind === 'number' && (ablConfig.fields.find(f => f.id === 'amount') as { hint?: string }).hint?.includes('Lines usually start around $2MM; some lenders go lower.') === true)

const eqConfig = roiConfig('equipment-financing-roi-calculator')
const eqStart = exampleValues(eqConfig)
const eq = runRoi('equipment-financing-roi-calculator', eqConfig.fields, eqStart) as RoiOutcome
const eqPriced = priceOffer({ funding: 340000, apr: 0.09, termMonths: 60, freq: 'monthly' })
check('equipment: interest is the annuity interest, payback is price plus interest over monthly profit', !!eqPriced && near(eq.cost, eqPriced.cost, 1e-6) && eq.extra?.value === `${Math.round((340000 + eqPriced.cost) / 10500)} months`, JSON.stringify(eq.extra))
check('equipment: net is profit over the term minus price and interest', !!eqPriced && near(eq.netGain, 10500 * 60 - 340000 - eqPriced.cost, 1e-6))
const eqDown = runRoi('equipment-financing-roi-calculator', eqConfig.fields, { ...eqStart, down: '30000' }) as RoiOutcome
check('equipment: a down payment cuts the interest', eqDown.cost < eq.cost)
check('equipment: a down payment at or above the price is refused', typeof runRoi('equipment-financing-roi-calculator', eqConfig.fields, { ...eqStart, down: '340000' }) === 'string')
check('equipment year-end example does not pay back within the term', (() => { const r = runRoi('equipment-financing-roi-calculator', eqConfig.fields, { ...eqStart, ...eqConfig.situations.find(s => s.id === 'year-end')!.values }) as RoiOutcome; return r.verdict.level === 'loses' && /Longer than the loan term/.test(r.extra?.sub ?? '') })())

const poConfig = roiConfig('purchase-order-financing-roi-calculator')
const poStart = exampleValues(poConfig)
const poOut = runRoi('purchase-order-financing-roi-calculator', poConfig.fields, poStart) as RoiOutcome
check('PO calculator: $500,000 order, supplier 70%: profit $150,000, fee $21,875', near(poOut.profit, 150000, 1e-6) && near(poOut.cost, 21875, 1e-6) && near(poOut.netGain, 128125, 1e-6))
check('PO fee band is 2%–3% per 30 days', RANGES.poFee.min === 2 && RANGES.poFee.max === 3 && RANGES.poFee.caption === 'Typical: 2%–3% per 30 days')

const bridgeConfig = roiConfig('bridge-loan-roi-calculator')
const bridgeStart = exampleValues(bridgeConfig)
const bridgeOut = runRoi('bridge-loan-roi-calculator', bridgeConfig.fields, bridgeStart) as RoiOutcome
check('bridge: $300,000 at 12% for 5 months plus 1 point costs $18,000', near(bridgeOut.cost, 18000, 1e-6), String(bridgeOut.cost))
check('bridge FAQ arithmetic: two points on $500,000 is $10,000', bridgeConfig.faqs.some(f => f.answer.includes('$10,000')) && 500000 * 0.02 === 10000)

const sbaConfig = roiConfig('sba-loan-roi-calculator')
const sbaStart = exampleValues(sbaConfig)
const sbaPriced = priceOffer({ funding: 1250000, apr: 0.115, termMonths: 120, freq: 'monthly' })
const sba = runRoi('sba-loan-roi-calculator', sbaConfig.fields, sbaStart) as RoiOutcome
check('SBA: ten years of profit and the annuity interest', !!sbaPriced && near(sba.profit, 2160000, 1e-6) && near(sba.cost, sbaPriced.cost, 1e-6))
check('SBA: cost of waiting is ten weeks of profit', near(costOfWaiting(2160000, 520, 10) ?? 0, 41538.46, 0.01) && sba.extra?.label === 'Cost of waiting' && sba.extra.value === money1(41538.46))
check('SBA: net is profit minus interest minus waiting', !!sbaPriced && near(sba.netGain, 2160000 - sbaPriced.cost - 41538.46, 0.01))
const sbaNoWait = runRoi('sba-loan-roi-calculator', sbaConfig.fields, { ...sbaStart, wait: '' }) as RoiOutcome
check('SBA: no wait, no waiting line', sbaNoWait.extra === undefined && sbaNoWait.netGain > sba.netGain)
check('SBA contract example: waiting can outweigh the interest saved', (() => { const r = runRoi('sba-loan-roi-calculator', sbaConfig.fields, { ...sbaStart, ...sbaConfig.situations.find(s => s.id === 'contract')!.values }) as RoiOutcome; return Number(r.extra?.value.replace(/[^0-9]/g, '')) > 20000 })())

const locConfig = roiConfig('business-line-of-credit-roi-calculator')
const locStart = exampleValues(locConfig)
const loc = runRoi('business-line-of-credit-roi-calculator', locConfig.fields, locStart) as RoiOutcome
check('line of credit: $100,000 at 16% for 5 months is $6,667', near(loc.cost, 6666.67, 0.01))
const locFee = runRoi('business-line-of-credit-roi-calculator', locConfig.fields, { ...locStart, fee: '1' }) as RoiOutcome
check('line of credit: a 1% fee adds $1,000', near(locFee.cost - loc.cost, 1000, 1e-6))
check('line of credit: a big order on a thin margin barely pays; a three-year balance is a cost-only case', (runRoi('business-line-of-credit-roi-calculator', locConfig.fields, { ...locStart, ...locConfig.situations.find(s => s.id === 'big-order')!.values }) as RoiOutcome).verdict.level === 'barely' && locConfig.situations.find(s => s.id === 'draws')?.mode === 'cost-only' && locConfig.situations.find(s => s.id === 'draws')?.values.months === '36')

const invConfig = roiConfig('inventory-financing-roi-calculator')
const invStart = exampleValues(invConfig)
const inv = runRoi('inventory-financing-roi-calculator', invConfig.fields, invStart) as RoiOutcome
check('inventory: $300,000 at 18% for 90 days is $13,315; profit $150,000', near(inv.cost, 13315.07, 0.01) && near(inv.profit, 150000, 1e-6))
const invSlow = runRoi('inventory-financing-roi-calculator', invConfig.fields, invStart, invConfig.scenarios[2]) as RoiOutcome
check('inventory: 30 more days adds a third of the interest', near(invSlow.cost, 300000 * 0.18 * (120 / 365), 0.01))
check('every verdict level appears somewhere across the situations', (() => {
  const levels = new Set<string>()
  for (const c of roiCalculators) {
    const start = Object.fromEntries(c.fields.map(f => [f.id, f.default]))
    for (const sit of c.situations) {
      const r = runRoi(c.id, c.fields, { ...start, ...sit.values })
      if (typeof r !== 'string') levels.add(r.verdict.level)
    }
  }
  return levels.size === 4
})())
check('every ROI page has at least one honest example that does not pay', roiCalculators.every(c => {
  const start = Object.fromEntries(c.fields.map(f => [f.id, f.default]))
  return c.situations.some(sit => { const r = runRoi(c.id, c.fields, { ...start, ...sit.values }); return typeof r !== 'string' && (r.verdict.level === 'loses' || r.verdict.level === 'barely') })
}))

// ROI pre-fill: the published parameters, clamped and hostile-safe.
const sortedJson = (o: Record<string, string> | undefined) => JSON.stringify(Object.entries(o ?? {}).sort(([a], [b]) => a.localeCompare(b)))
const roiPf = (slug: string, qs: string) => parsePrefill(slug, new URLSearchParams(qs)).values
const mcaPf = roiPf('merchant-cash-advance-roi-calculator', 'amount=90000&factor=1.4&months=4&revenue=200000&margin=25&fee=3')
check('prefill MCA: every param applies', sortedJson(mcaPf.roi) === sortedJson({ amount: '90000', factor: '1.4', months: '4', revenue: '200000', margin: '25', fee: '3' }), JSON.stringify(mcaPf))
check('prefill situation loads the example, then params override it', (() => { const v = roiPf('merchant-cash-advance-roi-calculator', 'situation=big-order&amount=55000'); return v.situation === 'big-order' && v.roi?.amount === '55000' && v.roi?.factor === '1.35' && v.roi?.revenue === '250000' })())
check('prefill RBF frequency maps known values only', roiPf('revenue-based-financing-roi-calculator', 'freq=monthly').roi?.freq === 'monthly' && roiPf('revenue-based-financing-roi-calculator', 'freq=daily').roi === undefined && roiPf('revenue-based-financing-roi-calculator', 'freq=MONTHLY').roi === undefined)
check('prefill factoring params', sortedJson(roiPf('invoice-factoring-roi-calculator', 'amount=50000&advance=80&fee=3&days=90&revenue=30000&margin=10').roi) === sortedJson({ amount: '50000', advance: '80', fee: '3', days: '90', revenue: '30000', margin: '10' }))
check('prefill equipment, PO, bridge, SBA, line and inventory own params', roiPf('equipment-financing-roi-calculator', 'down=20000&apr=8&months=48').roi?.down === '20000' && roiPf('purchase-order-financing-roi-calculator', 'supplier=65&other=5000&days=60&fee=2.5').roi?.supplier === '65' && roiPf('bridge-loan-roi-calculator', 'points=1.5&apr=14&months=6').roi?.points === '1.5' && roiPf('sba-loan-roi-calculator', 'wait=12&apr=10').roi?.wait === '12' && roiPf('business-line-of-credit-roi-calculator', 'months=3&apr=18&fee=1').roi?.months === '3' && roiPf('inventory-financing-roi-calculator', 'days=120&apr=20').roi?.days === '120')
check('prefill clamps ROI values to field bounds', (() => { const r = roiPf('bridge-loan-roi-calculator', 'amount=99999999999999&months=900&apr=9999&points=90&margin=400').roi; return r?.amount === '10000000000' && r?.months === '120' && r?.apr === '300' && r?.points === '10' && r?.margin === '100' })())
check('prefill zero optional fields apply, zero required ones do not', roiPf('bridge-loan-roi-calculator', 'points=0').roi?.points === '0' && roiPf('bridge-loan-roi-calculator', 'amount=0').roi === undefined && roiPf('merchant-cash-advance-roi-calculator', 'margin=0').roi?.margin === '0')
for (const qs of hostileQs) {
  for (const slug of ROI_SLUGS) {
    const v = roiPf(slug, qs)
    const config = roiConfig(slug)
    const bad = Object.entries(v.roi ?? {}).filter(([k, x]) => { const f = config.fields.find(g => g.id === k); return !f || (f.kind === 'number' ? !/^\d+(\.\d+)?$/.test(x) : !f.options.some(o => o.value === x)) })
    check(`hostile query is safe: ${slug} ?${qs.slice(0, 30)}`, bad.length === 0 && (v.situation === undefined || config.situations.some(s => s.id === v.situation)), JSON.stringify(v))
  }
}
check('prefill ignores the ROI params on other tools', roiPf('factor-rate-to-apr', 'days=30&supplier=60&wait=4').roi === undefined && roiPf('merchant-cash-advance-roi-calculator', 'invoice=5&apr=10').roi === undefined)
check('prefill from=funding works on ROI pages', parsePrefill('sba-loan-roi-calculator', new URLSearchParams('from=funding')).fromFunding)
check('every ROI model is a function', Object.values(MODELS).every(m => typeof m === 'function'))


// ---------------------------------------------------------------------------------------------
// Say the assumption, cost-only mode for must-pay needs, and the fees you may not see.
// ---------------------------------------------------------------------------------------------
const src = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')
const payoffSrc = src('../src/components/calculators/payoff-calculator.tsx')
const productSrc = src('../src/components/calculators/product-roi-calculator.tsx')
const hostSrc = src('../src/components/calculators/calculator-host.tsx')
const between = (text: string, from: string, to: string) => text.slice(text.indexOf(from), text.indexOf(to, text.indexOf(from)))

// 1. The assumption line, next to Expected profit, on all 11 ROI pages; the other half and the fee bullet in How we calculate.
check('assumption line wording', ASSUMPTION_LINE === 'Assumes you would not earn this profit without the money.' && words(ASSUMPTION_LINE) <= 14)
check('assumption method wording', ASSUMPTION_METHOD === 'If you would earn it anyway, only the extra profit counts.')
check('fees method wording', FEES_METHOD === 'Fees come out of the cash you receive, so they raise the real rate.')
check('the generic tool shows the assumption on its Expected profit stat', /<Stat label="Expected profit"[^\n]*sub=\{ASSUMPTION_LINE\}/.test(payoffSrc))
check('the per-product tool shows the assumption on its profit stat', /<Stat label=\{config\.profitLabel\}[^\n]*sub=\{ASSUMPTION_LINE\}/.test(productSrc))
check('the host routes the generic tool and all ten products to those two components', /'alternative-funding-roi-calculator': PayoffCalculator/.test(hostSrc) && /ROI_SLUGS\.map/.test(hostSrc) && /ProductRoiCalculator/.test(hostSrc))
const elevenRoi = calculators.filter(c => c.group === 'roi')
check('there are 11 ROI pages, and each carries the other half and the fee bullet in How we calculate', elevenRoi.length === 11 && elevenRoi.every(c => c.method.includes(ASSUMPTION_METHOD) && c.method.includes(FEES_METHOD)))
check('the cost tools do not get the ROI-only bullets', calculators.filter(c => c.group === 'cost').every(c => !c.method.includes(ASSUMPTION_METHOD)))
check('no profit stat appears in the cost-only branch of either tool', (() => {
  const a = between(payoffSrc, 'costResult ? (', ') : result && (')
  const b = between(productSrc, "'mode' in result ? (", ') : (')
  return a.length > 200 && b.length > 200 && ![a, b].some(t => /Expected profit|profitLabel|netLabel|Net gain|Break-even|breakEven|VerdictChip|Pays for itself|verdict|ASSUMPTION_LINE/.test(t))
})())

// 2. Fees you may not see: one fee field, one label, one caption, taken out of the cash you receive.
check('fee label and caption', FEE_FIELD.label === 'Fees in your quote (optional)' && FEE_FIELD.caption === 'Broker or origination fees count. Check your quote.' && words(FEE_FIELD.caption) <= 8)
check('the existing 0%–6% typical caption is unchanged', RANGES.fee.caption === 'Typical: 0%–6%')
const FEE_PAGES = ['merchant-cash-advance-roi-calculator', 'revenue-based-financing-roi-calculator', 'asset-based-lending-roi-calculator', 'equipment-financing-roi-calculator', 'bridge-loan-roi-calculator', 'sba-loan-roi-calculator', 'business-line-of-credit-roi-calculator', 'inventory-financing-roi-calculator'] as const
for (const slug of FEE_PAGES) {
  const c = roiConfig(slug)
  const fees = c.fields.filter(f => f.id === 'fee')
  const f = fees[0]
  check(`${slug} has exactly one fee field, labelled and captioned`, fees.length === 1 && f.kind === 'number' && f.label === FEE_FIELD.label && f.hint === FEE_FIELD.caption && f.suffix === '%' && f.param === 'fee' && f.group === 'deal' && !!f.optional, JSON.stringify(f))
  check(`${slug} fee field adds no new numeric band`, f.kind === 'number' && (f.range === undefined || f.range === 'fee'))
}
check('factoring and purchase-order fees stay the per-30-days rate, not relabelled', (['invoice-factoring-roi-calculator', 'purchase-order-financing-roi-calculator'] as const).every(slug => roiConfig(slug).fields.find(f => f.id === 'fee')?.label === 'Fee per 30 days'))
check('the generic offer-in-hand fee and the three cost tools use the one label and caption', ['payoff-calculator', 'factor-rate-calculator', 'loan-cost-calculator', 'compare-offers-calculator'].every(n => { const t = src(`../src/components/calculators/${n}.tsx`); return t.includes('label={FEE_FIELD.label}') && t.includes('FEE_FIELD.caption') && !t.includes('Upfront fee (optional)') }))
const feeOf = (slug: (typeof FEE_PAGES)[number], fee: string, extra: Record<string, string> = {}) => {
  const c = roiConfig(slug)
  const start = exampleValues(c)
  return runRoi(slug, c.fields, { ...start, ...extra, fee }) as RoiOutcome
}
const feeBase: Record<string, [number, number]> = {}
for (const slug of FEE_PAGES) {
  const none = feeOf(slug, '')
  const two = feeOf(slug, '2')
  feeBase[slug] = [none.cost, two.cost]
  check(`${slug}: a 2% fee raises the cost`, two.cost > none.cost)
  check(`${slug}: the fee shows up in the figures`, JSON.stringify(two.details).includes('Fees') || JSON.stringify(two.details).includes('You receive') || slug === 'sba-loan-roi-calculator', JSON.stringify(two.details))
}
check('revolving fee is a share of the draw, taken from the cash received (ABL, line, bridge, inventory)', near(feeBase['asset-based-lending-roi-calculator'][1] - feeBase['asset-based-lending-roi-calculator'][0], 30000, 1e-6) && near(feeBase['inventory-financing-roi-calculator'][1] - feeBase['inventory-financing-roi-calculator'][0], 6000, 1e-6) && near(feeBase['bridge-loan-roi-calculator'][1] - feeBase['bridge-loan-roi-calculator'][0], 6000, 1e-6))
check('ABL: a 2% fee on a $1,500,000 draw receives $1,470,000', feeOf('asset-based-lending-roi-calculator', '2').details.find(d => d.label === 'You receive')?.value === '$1,470,000')
const eqFeeP = priceOffer({ funding: 340000, apr: 0.09, feePct: 0.02, termMonths: 60, freq: 'monthly' })
check('equipment: a fee comes off the financed cash, exactly as priceOffer does', !!eqFeeP && near(feeOf('equipment-financing-roi-calculator', '2').cost, eqFeeP.cost, 1e-6) && feeOf('equipment-financing-roi-calculator', '2').details.some(d => d.label === 'Fees' && d.value === '$6,800'))
check('MCA: a 5% fee leaves $47,500 of cash on $50,000 and raises the cost by $2,500', (() => { const r = feeOf('merchant-cash-advance-roi-calculator', '5'); return r.details.find(d => d.label === 'You receive')?.value === '$47,500' && near(r.cost, 17500, 1e-6) })())
check('RBF: the new fee field prices like the offer function', (() => { const r = feeOf('revenue-based-financing-roi-calculator', '3'); const p = priceOffer({ funding: 300000, factor: 1.28, feePct: 0.03, termMonths: 15, freq: 'weekly' }); return !!p && near(r.cost, p.cost, 1e-6) })())
check('a fee above 30% is refused with a plain message', FEE_PAGES.every(slug => slug === 'sba-loan-roi-calculator' || typeof feeOf(slug, '45') === 'string'))

// 3. Cost-only math: $80,000 for 3 months, protects $120,000, under each reference structure.
const COST_BASE = { amount: 80000, termMonths: 3, protects: 120000 }
const mBank = 0.11 / 12
const bankPmt3 = (80000 * mBank) / (1 - Math.pow(1 + mBank, -3))
const bankCost3 = bankPmt3 * 3 - 80000
const cost80 = evaluateCostOnly(COST_BASE)
check('cost-only example prices', cost80 !== null)
if (cost80) {
  const [bank, rbf, adv] = cost80.structures
  check('cost-only structures in order', cost80.structures.map(x => x.id).join() === 'bank,revenue,advance')
  check('cost-only cost: bank closed form, revenue-based $20,000, advance $28,000', near(bank.cost, bankCost3, 1e-6) && near(rbf.cost, 20000, 1e-6) && near(adv.cost, 28000, 1e-6), JSON.stringify(cost80.structures.map(x => x.cost)))
  check('cost-only per dollar: cost over the cash received', near(bank.perDollar, bankCost3 / 80000, 1e-9) && near(rbf.perDollar, 0.25, 1e-9) && near(adv.perDollar, 0.35, 1e-9))
  check('cost-only per month: cost over 3 months', near(bank.perMonth, bankCost3 / 3, 1e-6) && near(rbf.perMonth, 20000 / 3, 1e-6) && near(adv.perMonth, 28000 / 3, 1e-6))
  check('cost-only share of what it protects: cost over $120,000', near(bank.share ?? -1, bankCost3 / 120000, 1e-9) && near(rbf.share ?? -1, 1 / 6, 1e-9) && near(adv.share ?? -1, 28000 / 120000, 1e-9))
  check('cost-only chips are neutral: lowest cost and higher cost only', cost80.structures.map(x => x.chip).join() === 'lowest,higher,higher')
  check('cost-only ranges', near(cost80.costRange.min, bankCost3, 1e-6) && near(cost80.costRange.max, 28000, 1e-6) && near(cost80.perDollarRange.max, 0.35, 1e-9) && near(cost80.perMonthRange.max, 28000 / 3, 1e-6) && near(cost80.shareRange?.max ?? -1, 28000 / 120000, 1e-9))
  const keys = JSON.stringify(Object.keys(cost80)) + JSON.stringify(Object.keys(bank))
  check('cost-only result carries no profit, break-even, net gain or verdict', !/profit|breakEven|netGain|verdict/i.test(keys) && !/profit|break-?even|net gain|pays for itself|verdict/i.test(JSON.stringify(cost80)), keys)
}
const costNoProtects = evaluateCostOnly({ amount: 80000, termMonths: 3 })
check('cost-only without "what it protects" has no share', !!costNoProtects && costNoProtects.shareRange === null && costNoProtects.structures.every(x => x.share === null))
check('cost-only with $0 protected has no share', evaluateCostOnly({ amount: 80000, termMonths: 3, protects: 0 })?.shareRange === null)
const costOffer = evaluateCostOnly(COST_BASE, 'planned', { pricing: 'factor', rate: 1.3, feePct: 0.05 })
check('cost-only offer in hand: a 5% fee cuts the cash received and counts in the cost', !!costOffer?.offer && near(costOffer.offer.cost, 28000, 1e-6) && near(costOffer.offer.perDollar, 28000 / 76000, 1e-9) && costOffer.offer.chip === 'higher')
check('cost-only: a month longer raises the bank cost, not the factor cost, and per month divides by 4', (() => { const l = evaluateCostOnly(COST_BASE, 'late-payment'); return !!l && !!cost80 && l.input.termMonths === 4 && l.structures[0].cost > cost80.structures[0].cost && near(l.structures[2].cost, 28000, 1e-6) && near(l.structures[2].perMonth, 7000, 1e-6) })())
check('cost-only: the revenue stress is not offered, only a delay', evaluateCostOnly(COST_BASE, 'lower-revenue')?.input.termMonths === 3 && !/Revenue 20% lower/.test(between(payoffSrc, 'const COST_SCENARIOS', 'export function')) && /Takes 1 month longer/.test(payoffSrc))
check('cost-only invalid input returns null', [{ ...COST_BASE, amount: 0 }, { ...COST_BASE, amount: -1 }, { ...COST_BASE, termMonths: 0 }, { ...COST_BASE, termMonths: 121 }, { ...COST_BASE, protects: -5 }, { ...COST_BASE, protects: NaN }, { ...COST_BASE, amount: NaN }].every(i => evaluateCostOnly(i) === null))
check('cost-only needs no revenue or margin: they are not inputs at all', !('revenue' in COST_BASE) && checkCostOnly(COST_BASE) === null)
check('the cost-only line and the generic situations', COST_ONLY_LINE === 'The return is keeping people paid and the business running. Only the cost matters.' && PAYOFF_SITUATIONS.filter(x => x.mode === 'cost-only').every(x => x.revenue === '' && x.margin === '' && words(x.description) <= 14 && x.description.endsWith('.')) && PAYOFF_SITUATIONS.find(x => x.id === 'payroll-gap')?.amount === '80000' && PAYOFF_SITUATIONS.find(x => x.id === 'payroll-gap')?.termMonths === '3' && PAYOFF_SITUATIONS.find(x => x.id === 'payroll-gap')?.protects === '120000')
check('every situation carries a mode, and only cost-only ones carry a protects value', PAYOFF_SITUATIONS.every(x => (x.mode === 'return' || x.mode === 'cost-only') && (x.mode === 'cost-only' || x.protects === '')) && roiCalculators.every(c => c.situations.every(x => (x.mode === 'return' && !x.protects) || x.mode === 'cost-only')))

// Cost-only on the ten product models.
const COST_PAGES: Record<string, string[]> = {
  'merchant-cash-advance-roi-calculator': ['refinance', 'payroll-gap', 'tax-bill', 'repair'],
  'revenue-based-financing-roi-calculator': ['refinance', 'bridge', 'tax-bill', 'payroll-gap'],
  'invoice-factoring-roi-calculator': ['slow-payer', 'payroll-gap', 'gc-wait', 'government', 'insurance'],
  'asset-based-lending-roi-calculator': ['bank-exit', 'graduation'],
  'equipment-financing-roi-calculator': ['replacement', 'sale-leaseback'],
  'purchase-order-financing-roi-calculator': ['hold-price'],
  'bridge-loan-roi-calculator': ['closing', 'sale', 'refinance', 'appraisal-gap'],
  'sba-loan-roi-calculator': ['buy-building', 'refinance'],
  'business-line-of-credit-roi-calculator': ['payroll-gap', 'refinance', 'draws', 'unexpected-bill'],
  'inventory-financing-roi-calculator': ['supplier-terms'],
}
for (const c of roiCalculators) {
  const ids = c.situations.filter(x => x.mode === 'cost-only').map(x => x.id)
  check(`${c.id} cost-only situations are the planned ones`, ids.join() === (COST_PAGES[c.id] ?? []).join(), ids.join())
  check(`${c.id} cost-only stress options keep planned first and never touch revenue or margin`, c.costScenarios[0].id === 'planned' && c.costScenarios.every(x => !x.scale && Object.keys(x.add ?? {}).every(k => k !== 'revenue' && k !== 'margin')))
  const start = Object.fromEntries(c.fields.map(f => [f.id, f.default]))
  for (const sit of c.situations.filter(x => x.mode === 'cost-only')) {
    const raw = { ...start, ...sit.values }
    const a = runCostOnly(c.id, c.fields, raw, sit.protects)
    const b = runCostOnly(c.id, c.fields, { ...raw, revenue: '999999', margin: '99' }, sit.protects)
    check(`${c.id} cost-only ${sit.id}: revenue and margin change nothing`, typeof a !== 'string' && JSON.stringify(a) === JSON.stringify(b))
    check(`${c.id} cost-only ${sit.id}: no profit, break-even, net gain or verdict anywhere`, typeof a !== 'string' && !/profit|break-?even|net gain|pays for itself|verdict|netGain/i.test(JSON.stringify(a)), JSON.stringify(a))
    for (const sc of c.costScenarios.slice(1)) {
      const r = runCostOnly(c.id, c.fields, raw, sit.protects, sc)
      check(`${c.id} cost-only ${sit.id}: ${sc.id} costs at least as much`, typeof r !== 'string' && typeof a !== 'string' && r.cost >= a.cost - 1e-6)
    }
  }
}
const mcaPayroll = roiConfig('merchant-cash-advance-roi-calculator')
const mcaPayrollRaw = { ...Object.fromEntries(mcaPayroll.fields.map(f => [f.id, f.default])), ...mcaPayroll.situations.find(x => x.id === 'payroll-gap')!.values }
const mcaCost = runCostOnly('merchant-cash-advance-roi-calculator', mcaPayroll.fields, mcaPayrollRaw, '90000') as CostOnlyOutcome
check('MCA payroll gap cost-only: $60,000 at 1.30 for 4 months', near(mcaCost.cost, 18000, 1e-6) && near(mcaCost.perDollar, 0.3, 1e-9) && near(mcaCost.perMonth, 4500, 1e-6) && near(mcaCost.share ?? -1, 0.2, 1e-9) && mcaCost.protects === 90000)
check('MCA cost-only with a 5% fee: cash received falls, per dollar is over the cash received', (() => { const r = runCostOnly('merchant-cash-advance-roi-calculator', mcaPayroll.fields, { ...mcaPayrollRaw, fee: '5' }, '') as CostOnlyOutcome; return near(r.received, 57000, 1e-6) && near(r.cost, 21000, 1e-6) && near(r.perDollar, 21000 / 57000, 1e-9) && r.share === null })())
const facPay = roiConfig('invoice-factoring-roi-calculator')
const facPayRaw = { ...Object.fromEntries(facPay.fields.map(f => [f.id, f.default])), ...facPay.situations.find(x => x.id === 'payroll-gap')!.values }
const facCost = runCostOnly('invoice-factoring-roi-calculator', facPay.fields, facPayRaw, '120000') as CostOnlyOutcome
// The calibration pack's worked pattern: $120,000 of payroll covered for 60 days at an 85% advance and 1.5% per 30 days.
const payrollInvoice = 120000 / 0.85
const payrollPriced = priceFactoring({ invoice: payrollInvoice, advancePct: 0.85, feePctPer30: 0.015, daysOpen: 60 })
check('payroll-gap worked pattern: about $141K of invoices, a fee of about $4,235, 3.5% of the $120,000 payroll', !!payrollPriced && near(payrollInvoice, 141176.47, 0.01) && near(payrollPriced.advance, 120000, 1e-6) && near(payrollPriced.fee, 4235.29, 0.01) && near(payrollPriced.fee / 120000, 0.0353, 5e-5))
check('payroll-gap worked pattern, paid in 90 days instead: about $6,350, 5.3% of the payroll', (() => { const p = priceFactoring({ invoice: payrollInvoice, advancePct: 0.85, feePctPer30: 0.015, daysOpen: 90 }); return !!p && near(p.fee, 6352.94, 0.01) && near(p.fee / 120000, 0.0529, 5e-5) })())
check('the factoring payroll-gap chip reproduces it: fee $4,235, cash $120,000, 3.5% of what it protects', near(facCost.cost, 4235.29, 0.5) && near(facCost.received, 120000, 1) && near(facCost.perMonth, facCost.cost / 2, 1e-6) && near(facCost.share ?? -1, 0.0353, 5e-4) && facCost.protects === 120000 && facPay.situations.find(x => x.id === 'payroll-gap')!.protects === '120000')
check('the factoring slow-payer chip: a 60-day invoice at 1.5% per 30 days costs 3.0% of the invoice', (() => { const r = runCostOnly('invoice-factoring-roi-calculator', facPay.fields, { ...facPayRaw, ...facPay.situations.find(x => x.id === 'slow-payer')!.values }, '40000') as CostOnlyOutcome; return near(r.cost, 1200, 1e-6) && near(r.share ?? -1, 0.03, 1e-9) })())
check('factoring situations in the published order, with the typical defaults (85%, 1.5% per 30 days, 60 days) on the first two', facPay.situations.map(x => x.id).join() === 'slow-payer,payroll-gap,big-customer,gc-wait,government,insurance' && facPay.situations.slice(0, 2).every(x => x.values.advance === '85' && x.values.fee === '1.5' && x.values.days === '60') && facPay.situations.every(x => inTypicalBand('factoringFee', parseNumber(x.values.fee)) && rangeNote('advanceRate', parseNumber(x.values.advance)) === null))
check('factoring extra-work case stays a return case, both selectable (one return, five must-pay cases)', facPay.situations.filter(x => x.mode === 'return').length === 1 && facPay.situations.filter(x => x.mode === 'cost-only').length === 5 && typeof runRoi('invoice-factoring-roi-calculator', facPay.fields, { ...facPayRaw, revenue: '100000', margin: '12' }) !== 'string')
check('factoring cost-only inputs: invoice, advance, fee per 30 days, days; no extra-revenue or margin field is shown', facPay.fields.filter(f => f.kind === 'number' && !f.returnOnly).map(f => f.id).join() === 'amount,advance,fee,days' && facPay.fields.filter(f => f.kind === 'number' && f.returnOnly).map(f => f.id).join() === 'revenue,margin')
check('factoring late stress adds a month of fee in cost-only: 60 to 90 days takes the payroll case to $6,353, 5.3% of the payroll', (() => { const r = runCostOnly('invoice-factoring-roi-calculator', facPay.fields, facPayRaw, '120000', facPay.costScenarios[1]) as CostOnlyOutcome; return near(r.cost, 6352.94, 0.5) && near(r.share ?? -1, 0.0529, 5e-4) })())
const eqB = roiConfig('equipment-financing-roi-calculator')
const eqBRaw = { ...Object.fromEntries(eqB.fields.map(f => [f.id, f.default])), ...eqB.situations.find(x => x.id === 'replacement')!.values }
const eqBCost = runCostOnly('equipment-financing-roi-calculator', eqB.fields, eqBRaw, '') as CostOnlyOutcome
const eqBPriced = priceOffer({ funding: 80000, apr: 0.1, termMonths: 48, freq: 'monthly' })
check('equipment replacement cost-only: the interest on the financed price', !!eqBPriced && near(eqBCost.cost, eqBPriced.cost, 1e-6) && near(eqBCost.perMonth, eqBPriced.cost / 48, 1e-6))
check('cost-only reads a blank or garbled "what it protects" as none, and refuses an absurd one', (runCostOnly('merchant-cash-advance-roi-calculator', mcaPayroll.fields, mcaPayrollRaw, 'abc') as CostOnlyOutcome).protects === null && typeof runCostOnly('merchant-cash-advance-roi-calculator', mcaPayroll.fields, mcaPayrollRaw, '99999999999999') === 'string')
check('return mode still refuses a cost-only situation with no revenue', typeof runRoi('merchant-cash-advance-roi-calculator', mcaPayroll.fields, { ...mcaPayrollRaw, revenue: '', margin: '' }) === 'string')
check('the stress select is hidden when only one option is left (factor-rate pages)', roiConfig('merchant-cash-advance-roi-calculator').costScenarios.length === 1 && roiConfig('revenue-based-financing-roi-calculator').costScenarios.length === 1 && /scenarios\.length > 1/.test(productSrc))

// 4. The cost-only context summary.
const costSummary = (() => {
  const r = evaluateCostOnly(COST_BASE)
  return r ? costOnlySummary('Alternative Funding ROI', '$80,000 for 3 months, protects $120,000', `${formatMoney(r.costRange.min)}–${formatMoney(r.costRange.max)}`) : ''
})()
check('generic cost-only summary reads "(cost only): $80,000 for 3 months, protects $120,000; cost $X"', costSummary === `Alternative Funding ROI (cost only): $80,000 for 3 months, protects $120,000; cost ${formatMoney(bankCost3)}–$28,000`, costSummary)
check('the generic tool builds its cost-only summary through that function', payoffSrc.includes('costOnlySummary(') && payoffSrc.includes("'Alternative Funding ROI'"))
check('per-product cost-only summary', roiSummary(mcaPayroll.summaryName, mcaCost) === 'Merchant Cash Advance ROI (cost only): $60,000 advance, 1.3 factor for 4 months, protects $90,000; cost $18,000', roiSummary(mcaPayroll.summaryName, mcaCost))
check('cost-only summaries carry no profit or assumption wording and fit a lead line', [costSummary, roiSummary(mcaPayroll.summaryName, mcaCost), roiSummary(facPay.summaryName, facCost)].every(t => t.length <= 300 && !/profit|net gain|assumes/i.test(t)))
check('return summaries carry the assumption when it fits, and always fit', roiCalculators.every(c => { const start = Object.fromEntries(c.fields.map(f => [f.id, f.default])); return c.situations.filter(x => x.mode === 'return').every(x => { const r = runRoi(c.id, c.fields, { ...start, ...x.values }); return typeof r === 'string' || roiSummary(c.summaryName, r).length <= 300 }) }))

// 5. Pre-fill carries the mode and `protects`.
const gp = pf('alternative-funding-roi-calculator', 'situation=payroll-gap&amount=80000&months=3&protects=120000').values
check('prefill payroll-gap: cost-only situation, no revenue or margin, protects applies', gp.situation === 'payroll-gap' && gp.funding === '80000' && gp.termMonths === '3' && gp.protects === '120000' && gp.revenue === undefined && gp.margin === undefined, JSON.stringify(gp))
check('prefill situation alone loads the example protects, then the param overrides it', pf('alternative-funding-roi-calculator', 'situation=payroll-gap').values.protects === '120000' && pf('alternative-funding-roi-calculator', 'situation=payroll-gap&protects=95000').values.protects === '95000' && pf('alternative-funding-roi-calculator', 'situation=tax-bill').values.protects === undefined)
check('prefill protects clamps to the amount bounds', pf('alternative-funding-roi-calculator', 'protects=99999999999999').values.protects === '10000000000' && pf('alternative-funding-roi-calculator', 'protects=0.4').values.protects === '1')
check('prefill protects: zero and garbage are ignored', ['0', '-5', 'abc', '1e9', '1,000', '$5', 'Infinity', 'NaN', '12abc', '5.', '', '%3Cscript%3E', '--5', '0x10', '9'.repeat(40)].every(x => pf('alternative-funding-roi-calculator', `protects=${x}`).values.protects === undefined && roiPf('invoice-factoring-roi-calculator', `protects=${x}`).protects === undefined))
check('prefill protects reaches every product page (each now has a cost-only example), and no other tool', ROI_SLUGS.every(x => roiPf(x, 'protects=120000').protects === '120000') && ['factor-rate-to-apr', 'total-cost-of-a-loan', 'compare-offers', 'invoice-factoring-cost'].every(x => roiPf(x, 'protects=120000').protects === undefined))
check('prefill situation selects a cost-only product example, and protects rides along', (() => { const v = roiPf('invoice-factoring-roi-calculator', 'situation=payroll-gap&protects=150000'); return v.situation === 'payroll-gap' && v.protects === '150000' && v.roi?.amount === '141176' && v.roi?.days === '60' })())
check('prefill protects is a plain number string, never touching the roi field values', (() => { const v = roiPf('invoice-factoring-roi-calculator', 'protects=150000&amount=50000'); return v.protects === '150000' && !('protects' in (v.roi ?? {})) })())
check('the tools start in cost-only mode from the prefill or from a cost-only first situation', /PAYOFF_SITUATIONS\.find\(s => s\.id === startSituation\)\?\.mode/.test(payoffSrc) && /config\.situations\.find\(s => s\.id === startId\)/.test(productSrc) && /useState\(start\?\.mode \?\? 'return'\)/.test(productSrc) && /prefill\?\.values\.protects/.test(productSrc) && /v\.protects/.test(payoffSrc))

// 6. Calibration: defaults sit at the size of real deals, and the refinance case is a neutral cost-only chip.
const firstOf = (slug: (typeof ROI_SLUGS)[number], id: string) => roiConfig(slug).situations[0].values[id]
check('defaults follow the real deal sizes (calibration pack): MCA $300K, revenue-based $300K, ABL $1.5M, equipment $340K over 60 months, PO $500K, SBA $1.25M, line $100K drawn, bridge $1M',
  firstOf('merchant-cash-advance-roi-calculator', 'amount') === '300000' && firstOf('revenue-based-financing-roi-calculator', 'amount') === '300000' && firstOf('asset-based-lending-roi-calculator', 'amount') === '1500000' &&
  firstOf('equipment-financing-roi-calculator', 'amount') === '340000' && firstOf('equipment-financing-roi-calculator', 'months') === '60' && firstOf('purchase-order-financing-roi-calculator', 'amount') === '500000' &&
  firstOf('sba-loan-roi-calculator', 'amount') === '1250000' && firstOf('business-line-of-credit-roi-calculator', 'amount') === '100000' && firstOf('bridge-loan-roi-calculator', 'amount') === '1000000')
check('the refinance case is a cost-only chip on the MCA, revenue-based and line-of-credit pages, in neutral words', (['merchant-cash-advance-roi-calculator', 'revenue-based-financing-roi-calculator', 'business-line-of-credit-roi-calculator'] as const).every(slug => {
  const x = roiConfig(slug).situations.find(y => y.id === 'refinance')
  return !!x && x.mode === 'cost-only' && words(x.description) <= 14 && !/consolidat|save|cheaper|lower your|eliminate/i.test(x.label + x.description)
}))
check('no situation anywhere markets debt consolidation', roiCalculators.every(c => c.situations.every(x => !/consolidat/i.test(x.label + x.description))))
check('every product page has between four and six situations; the generic tool keeps its eight', roiCalculators.every(c => c.situations.length >= 4 && c.situations.length <= 6) && PAYOFF_SITUATIONS.length === 8)
check('every product page has at least one must-pay (cost-only) situation and one return situation', roiCalculators.every(c => c.situations.some(x => x.mode === 'cost-only') && c.situations.some(x => x.mode === 'return')))
check('cost-first pages start in cost-only mode with revenue and margin still defaulted for a return pre-fill', (['merchant-cash-advance-roi-calculator', 'invoice-factoring-roi-calculator', 'bridge-loan-roi-calculator'] as const).every(slug => { const c = roiConfig(slug); return c.situations[0].mode === 'cost-only' && c.fields.filter(f => f.kind === 'number' && f.returnOnly).every(f => f.default !== '') }))

if (failures > 0) {
  console.error(`\n${failures} calculator check(s) failed.`)
  process.exit(1)
}
console.log('verify-calculators: all checks passed')
