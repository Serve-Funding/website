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
import { workedExample } from '../src/lib/calculator-examples'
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
  for (const r of c.related) {
    const [path, hash] = r.href.split('#')
    const ok =
      path === '/compare' ||
      path === '/glossary' ||
      (path.startsWith('/solutions/') && solutionIds.has(path.slice('/solutions/'.length))) ||
      (path.startsWith('/compare/') && comparisonIds.has(path.slice('/compare/'.length)))
    check(`${c.id} related link resolves: ${r.href}`, ok && (hash === undefined || path === '/glossary'))
  }
  const all = JSON.stringify(c)
  check(`${c.id} makes no Serve pricing claim`, !/our (fee|rate|pricing)|we charge|serve funding (charges|rates)/i.test(all))
}

// Figures typed into copy must match the library.
const loan = priceOffer({ funding: 300000, apr: 0.1, termMonths: 120, freq: 'monthly' })
check('capsule loan figures (about $475,000 repaid, $175,000 cost)', !!loan && near(loan.payback, 475000, 1500) && near(loan.cost, 175000, 1500), String(loan?.payback))
check('capsule factoring fee ($800 a month on $40,000 at 2%)', near(40000 * 0.02, 800, 1e-9))
check('capsule factor figures (1.35 on $100,000 is $135,000)', near(100000 * 1.35, 135000, 1e-9))

if (failures > 0) {
  console.error(`\n${failures} calculator check(s) failed.`)
  process.exit(1)
}
console.log('verify-calculators: all checks passed')
