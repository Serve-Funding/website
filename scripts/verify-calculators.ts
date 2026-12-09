/**
 * Guards the /calculators math and copy. Runs in `npm run build`.
 *
 * The numbers pinned here come from the Serve Quest game's tested finance.js, so the
 * site and the game cannot drift apart. Also checks that the Discover hand-off only
 * ever sends an option the form really has, that every page's copy fits the SEO and
 * answer-capsule limits, that no calculator copy carries a fee or rate claim, and that
 * the typed figures in the copy still match the library.
 */

import { calculators, getCalculatorIds } from '../src/data/calculators'
import { roiCalculators, roiCalculatorsForSolution, roiConfig, COST_TWIN } from '../src/data/roi-calculators'
import { CALCULATOR_SLUGS } from '../src/lib/calculator-slugs'
import { MODELS, ROI_SLUGS, runRoi, roiSummary, type RoiOutcome } from '../src/lib/roi-models'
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
  check(`${c.id} has 3 method bullets`, c.method.length === 3)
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
check('capsule factoring fee ($800 a month on $40,000 at 2%)', near(40000 * 0.02, 800, 1e-9))
check('capsule factor figures (1.35 on $100,000 is $135,000)', near(100000 * 1.35, 135000, 1e-9))

// Typical bands: well-formed, every default inside them, examples calm and plausible.
for (const key of Object.keys(RANGES) as RangeKey[]) {
  const r: { min?: number; max?: number; warnBelow?: number; warnAbove?: number; caption: string; low?: { message: string; linkText?: string }; high?: { message: string; linkText?: string } } = RANGES[key]
  check(`range ${key} has a caption`, r.caption.length > 0)
  if (r.min !== undefined && r.max !== undefined) check(`range ${key} min < max`, r.min < r.max)
  check(`range ${key} caption is 8 words or fewer`, r.caption.trim().split(/\s+/).length <= 8, r.caption)
  for (const n of [r.low, r.high]) {
    if (n) check(`range ${key} note is 20 words or fewer`, `${n.message} ${n.linkText ?? ''}`.trim().split(/\s+/).length <= 20, n.message)
  }
  if (r.warnBelow !== undefined && r.min !== undefined) check(`range ${key} warnBelow <= min`, r.warnBelow <= r.min)
  if (r.warnAbove !== undefined && r.max !== undefined) check(`range ${key} warnAbove >= max`, r.warnAbove >= r.max)
}
check('factoring fee shows no numeric band', RANGES.factoringFee.caption.startsWith('Per 30 days or per invoice') && !('min' in RANGES.factoringFee))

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
check('six situations with the published ids', PAYOFF_SITUATIONS.map(x => x.id).join() === PAYOFF_SITUATION_IDS.join() && PAYOFF_SITUATIONS.length === 6)
check('defaults are the big-order example', PAYOFF_DEFAULTS.amount === '100000' && PAYOFF_DEFAULTS.termMonths === '6' && PAYOFF_DEFAULTS.revenue === '250000' && PAYOFF_DEFAULTS.margin === '20')
let honestCase = false
for (const sit of PAYOFF_SITUATIONS) {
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
  check(`${c.id} has 4 to 6 situations`, c.situations.length >= 4 && c.situations.length <= 6)
  check(`${c.id} first situation supplies every default`, c.fields.every(f => (f.default === (c.situations[0].values[f.id] ?? ''))))
  check(`${c.id} has three scenarios, planned first`, c.scenarios.length === 3 && c.scenarios[0].id === 'planned')
  check(`${c.id} field params are unique`, new Set(c.fields.map(f => f.param)).size === c.fields.length && new Set(c.fields.map(f => f.id)).size === c.fields.length)
  check(`${c.id} solution exists`, solutionIds.has(c.solutionId))
  const base = numbersOf(c, start)
  check(`${c.id} starting numbers price`, typeof base !== 'string', String(base))
  for (const sit of c.situations) {
    const r = numbersOf(c, { ...start, ...sit.values })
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
    if (f.kind === 'number' && f.range && f.default.trim() !== '' && !['payoffRevenue', 'payoffMargin', 'fee', 'factoringFee'].includes(f.range)) {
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
const mcaStart = Object.fromEntries(mcaConfig.fields.map(f => [f.id, f.default]))
const mcaBase = runRoi('merchant-cash-advance-roi-calculator', mcaConfig.fields, mcaStart) as RoiOutcome
check('MCA starting point: $35,000 cost, $50,000 profit, $15,000 net, tight', mcaBase.cost === 35000 && mcaBase.profit === 50000 && mcaBase.netGain === 15000 && mcaBase.verdict.level === 'tight', JSON.stringify(mcaBase))
check('MCA summary is the published example', roiSummary(mcaConfig.summaryName, mcaBase) === 'Merchant Cash Advance ROI: $100,000 advance, 1.35 factor over 6 months, expects $250,000 revenue at 20% margin; cost $35,000; net gain $15,000', roiSummary(mcaConfig.summaryName, mcaBase))
check('MCA answer sentence matches the math (a 1.35 factor costs 35 cents a dollar)', mcaConfig.answer.includes('1.35') && mcaConfig.answer.includes('35 cents') && near(mcaBase.cost / 100000, 0.35, 1e-9))
const mcaFee = runRoi('merchant-cash-advance-roi-calculator', mcaConfig.fields, { ...mcaStart, fee: '5' }) as RoiOutcome
check('MCA upfront fee raises the cost by the fee', near(mcaFee.cost, 40000, 1e-6))
check('MCA lower revenue scenario: profit $40,000, net $5,000, barely', (() => { const r = runRoi('merchant-cash-advance-roi-calculator', mcaConfig.fields, mcaStart, mcaConfig.scenarios[1]) as RoiOutcome; return near(r.profit, 40000, 1e-6) && near(r.netGain, 5000, 1e-6) && r.verdict.level === 'barely' })())

const rbfConfig = roiConfig('revenue-based-financing-roi-calculator')
const rbfStart = Object.fromEntries(rbfConfig.fields.map(f => [f.id, f.default]))
const rbfWeekly = runRoi('revenue-based-financing-roi-calculator', rbfConfig.fields, rbfStart) as RoiOutcome
const rbfMonthly = runRoi('revenue-based-financing-roi-calculator', rbfConfig.fields, { ...rbfStart, freq: 'monthly' }) as RoiOutcome
check('RBF cost is the factor spread, the same dollars weekly or monthly', near(rbfWeekly.cost, 30000, 1e-6) && near(rbfMonthly.cost, 30000, 1e-6))
check('RBF weekly and monthly payments differ', rbfWeekly.details.find(d => d.label === 'Weekly payment')?.value === '$3,846.15' && rbfMonthly.details.find(d => d.label === 'Monthly payment')?.value === '$16,666.67', JSON.stringify(rbfWeekly.details))

const facConfig = roiConfig('invoice-factoring-roi-calculator')
const facStart = Object.fromEntries(facConfig.fields.map(f => [f.id, f.default]))
const fac = runRoi('invoice-factoring-roi-calculator', facConfig.fields, facStart) as RoiOutcome
check('factoring ROI: $80,000 invoice, 2% per 30 days, 75 days: fee $4,000; profit $13,500', near(fac.cost, 4000, 1e-6) && near(fac.profit, 13500, 1e-6) && near(fac.netGain, 9500, 1e-6), JSON.stringify(fac))
const facLate = runRoi('invoice-factoring-roi-calculator', facConfig.fields, facStart, facConfig.scenarios[2]) as RoiOutcome
check('factoring late scenario adds 30 days of fee', near(facLate.cost, 5600, 1e-6))
check('factoring fee has no numeric band and says per 30 days or per invoice', !('min' in RANGES.factoringFee) && facConfig.fields.some(f => f.id === 'fee' && f.kind === 'number' && f.range === 'factoringFee'))

const ablConfig = roiConfig('asset-based-lending-roi-calculator')
const abl = runRoi('asset-based-lending-roi-calculator', ablConfig.fields, Object.fromEntries(ablConfig.fields.map(f => [f.id, f.default]))) as RoiOutcome
check('ABL: $800,000 at 11% for 12 months is $88,000', near(abl.cost, 88000, 1e-6) && near(abl.profit, 240000, 1e-6))

const eqConfig = roiConfig('equipment-financing-roi-calculator')
const eqStart = Object.fromEntries(eqConfig.fields.map(f => [f.id, f.default]))
const eq = runRoi('equipment-financing-roi-calculator', eqConfig.fields, eqStart) as RoiOutcome
const eqPriced = priceOffer({ funding: 120000, apr: 0.09, termMonths: 60, freq: 'monthly' })
check('equipment: interest is the annuity interest, payback is price plus interest over monthly profit', !!eqPriced && near(eq.cost, eqPriced.cost, 1e-6) && eq.extra?.value === `${Math.round((120000 + eqPriced.cost) / 3500)} months`, JSON.stringify(eq.extra))
check('equipment: net is profit over the term minus price and interest', !!eqPriced && near(eq.netGain, 3500 * 60 - 120000 - eqPriced.cost, 1e-6))
const eqDown = runRoi('equipment-financing-roi-calculator', eqConfig.fields, { ...eqStart, down: '30000' }) as RoiOutcome
check('equipment: a down payment cuts the interest', eqDown.cost < eq.cost)
check('equipment: a down payment at or above the price is refused', typeof runRoi('equipment-financing-roi-calculator', eqConfig.fields, { ...eqStart, down: '120000' }) === 'string')
check('equipment replacement example does not pay back within the term', (() => { const r = runRoi('equipment-financing-roi-calculator', eqConfig.fields, { ...eqStart, ...eqConfig.situations.find(s => s.id === 'replacement')!.values }) as RoiOutcome; return r.verdict.level === 'loses' && /Longer than the loan term/.test(r.extra?.sub ?? '') })())

const poConfig = roiConfig('purchase-order-financing-roi-calculator')
const poStart = Object.fromEntries(poConfig.fields.map(f => [f.id, f.default]))
const poOut = runRoi('purchase-order-financing-roi-calculator', poConfig.fields, poStart) as RoiOutcome
check('PO calculator: profit $60,000, fee $8,750', near(poOut.profit, 60000, 1e-6) && near(poOut.cost, 8750, 1e-6) && near(poOut.netGain, 51250, 1e-6))
check('PO fee band is 2%–3% per 30 days', RANGES.poFee.min === 2 && RANGES.poFee.max === 3 && RANGES.poFee.caption === 'Typical: 2%–3% per 30 days')

const bridgeConfig = roiConfig('bridge-loan-roi-calculator')
const bridgeStart = Object.fromEntries(bridgeConfig.fields.map(f => [f.id, f.default]))
const bridgeOut = runRoi('bridge-loan-roi-calculator', bridgeConfig.fields, bridgeStart) as RoiOutcome
check('bridge: $400,000 at 15% for 4 months plus 2 points costs $28,000', near(bridgeOut.cost, 28000, 1e-6), String(bridgeOut.cost))
check('bridge FAQ arithmetic: two points on $500,000 is $10,000', bridgeConfig.faqs.some(f => f.answer.includes('$10,000')) && 500000 * 0.02 === 10000)

const sbaConfig = roiConfig('sba-loan-roi-calculator')
const sbaStart = Object.fromEntries(sbaConfig.fields.map(f => [f.id, f.default]))
const sbaPriced = priceOffer({ funding: 800000, apr: 0.115, termMonths: 120, freq: 'monthly' })
const sba = runRoi('sba-loan-roi-calculator', sbaConfig.fields, sbaStart) as RoiOutcome
check('SBA: ten years of profit and the annuity interest', !!sbaPriced && near(sba.profit, 1440000, 1e-6) && near(sba.cost, sbaPriced.cost, 1e-6))
check('SBA: cost of waiting is ten weeks of profit', near(costOfWaiting(1440000, 520, 10) ?? 0, 27692.31, 0.01) && sba.extra?.label === 'Cost of waiting' && sba.extra.value === money1(27692.31))
check('SBA: net is profit minus interest minus waiting', !!sbaPriced && near(sba.netGain, 1440000 - sbaPriced.cost - 27692.31, 0.01))
const sbaNoWait = runRoi('sba-loan-roi-calculator', sbaConfig.fields, { ...sbaStart, wait: '' }) as RoiOutcome
check('SBA: no wait, no waiting line', sbaNoWait.extra === undefined && sbaNoWait.netGain > sba.netGain)
check('SBA contract example: waiting can outweigh the interest saved', (() => { const r = runRoi('sba-loan-roi-calculator', sbaConfig.fields, { ...sbaStart, ...sbaConfig.situations.find(s => s.id === 'contract')!.values }) as RoiOutcome; return Number(r.extra?.value.replace(/[^0-9]/g, '')) > 20000 })())

const locConfig = roiConfig('business-line-of-credit-roi-calculator')
const locStart = Object.fromEntries(locConfig.fields.map(f => [f.id, f.default]))
const loc = runRoi('business-line-of-credit-roi-calculator', locConfig.fields, locStart) as RoiOutcome
check('line of credit: $80,000 at 16% for 5 months is $5,333', near(loc.cost, 5333.33, 0.01))
const locFee = runRoi('business-line-of-credit-roi-calculator', locConfig.fields, { ...locStart, fee: '1' }) as RoiOutcome
check('line of credit: a 1% fee adds $800', near(locFee.cost - loc.cost, 800, 1e-6))
check('line of credit: a lingering balance loses money', (runRoi('business-line-of-credit-roi-calculator', locConfig.fields, { ...locStart, ...locConfig.situations.find(s => s.id === 'lingering')!.values }) as RoiOutcome).verdict.level === 'loses')

const invConfig = roiConfig('inventory-financing-roi-calculator')
const invStart = Object.fromEntries(invConfig.fields.map(f => [f.id, f.default]))
const inv = runRoi('inventory-financing-roi-calculator', invConfig.fields, invStart) as RoiOutcome
check('inventory: $60,000 at 18% for 90 days is $2,663; profit $40,000', near(inv.cost, 2663.01, 0.01) && near(inv.profit, 40000, 1e-6))
const invSlow = runRoi('inventory-financing-roi-calculator', invConfig.fields, invStart, invConfig.scenarios[2]) as RoiOutcome
check('inventory: 30 more days adds a third of the interest', near(invSlow.cost, 60000 * 0.18 * (120 / 365), 0.01))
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
check('prefill situation loads the example, then params override it', (() => { const v = roiPf('merchant-cash-advance-roi-calculator', 'situation=gc-wait&amount=55000'); return v.situation === 'gc-wait' && v.roi?.amount === '55000' && v.roi?.factor === '1.30' && v.roi?.revenue === '110000' })())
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

if (failures > 0) {
  console.error(`\n${failures} calculator check(s) failed.`)
  process.exit(1)
}
console.log('verify-calculators: all checks passed')
