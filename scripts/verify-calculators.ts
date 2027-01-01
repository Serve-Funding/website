/**
 * Guards the one calculator (how a factor rate works): the math, the pre-fill contract, the copy limits, and that
 * nothing about how Serve is paid or what Serve charges is published through it. Runs in `npm run build`.
 */

import { existsSync, readFileSync } from 'node:fs'
import { calculators, getCalculator, getCalculatorIds } from '../src/data/calculators'
import { CALCULATOR_SLUGS } from '../src/lib/calculator-slugs'
import { FACTOR_DEFAULTS, FACTOR_EXAMPLES } from '../src/lib/calculator-defaults'
import { workedExample } from '../src/lib/calculator-examples'
import { parsePrefill } from '../src/lib/calculator-prefill'
import { checkOffer, formatApr, parseNumber, priceOffer } from '../src/lib/finance-math'
import { RANGES, inTypicalBand, rangeNote } from '../src/data/calculator-ranges'

let failures = 0
function check(name: string, ok: boolean, detail = '') {
  if (!ok) {
    failures++
    console.error(`FAIL ${name}${detail ? `: ${detail}` : ''}`)
  }
}
const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol
const read = (rel: string) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8')
const words = (s: string) => s.trim().split(/\s+/).length

// One calculator, one slug.
check('exactly one calculator, factor-rate-to-apr', calculators.length === 1 && calculators[0].id === 'factor-rate-to-apr')
check('the context allow-list is exactly that page', CALCULATOR_SLUGS.length === 1 && getCalculatorIds().join() === CALCULATOR_SLUGS.join())

// The math.
const mca = priceOffer({ funding: 100000, factor: 1.35, termMonths: 6, freq: 'daily' })
check('1.35 factor on $100,000: repay $135,000, cost $35,000, 35 cents per dollar', !!mca && near(mca.payback, 135000, 0.01) && near(mca.cost, 35000, 0.01) && near(mca.centsPerDollar, 0.35, 1e-9))
check('daily over six months is roughly a 126% APR', !!mca && mca.apr > 1.2 && mca.apr < 1.3, String(mca?.apr))
const plain = priceOffer({ funding: 50000, factor: 1.3, termMonths: 6, freq: 'daily' })
const fee = priceOffer({ funding: 50000, factor: 1.3, termMonths: 6, freq: 'daily', feePct: 0.05 })
check('an upfront fee raises the APR and cuts the cash received', !!plain && !!fee && fee.apr > plain.apr && fee.net < plain.net)
const short = priceOffer({ funding: 50000, factor: 1.3, termMonths: 4, freq: 'daily' })
const long = priceOffer({ funding: 50000, factor: 1.3, termMonths: 12, freq: 'daily' })
check('the same factor over a longer term is a lower APR', !!short && !!long && short.apr > long.apr)
check('input it cannot price is refused, never NaN', checkOffer({ funding: 0, factor: 1.3, termMonths: 6, freq: 'daily' }) !== null && priceOffer({ funding: 1000, factor: 0.9, termMonths: 6, freq: 'daily' }) === null)
for (const e of FACTOR_EXAMPLES) {
  const r = priceOffer({ funding: parseNumber(e.funding), factor: parseNumber(e.factor), termMonths: parseNumber(e.termMonths), freq: e.freq })
  check(`example "${e.label}" prices`, !!r && Number.isFinite(r.apr))
}
check('the defaults price', !!priceOffer({ funding: parseNumber(FACTOR_DEFAULTS.funding), factor: parseNumber(FACTOR_DEFAULTS.factor), termMonths: parseNumber(FACTOR_DEFAULTS.termMonths), freq: FACTOR_DEFAULTS.freq }))
check('the worked example is two sentences with a yearly rate', workedExample('factor-rate-to-apr').length === 2 && workedExample('factor-rate-to-apr')[1].includes(formatApr(priceOffer({ funding: 100000, factor: 1.3, termMonths: 6, freq: 'daily' })!.apr)))

// Typical bands.
check('factor band 1.20 to 1.50', RANGES.factor.min === 1.2 && RANGES.factor.max === 1.5 && inTypicalBand('factor', 1.35) && !inTypicalBand('factor', 1.7))
check('a factor above 1.60 gets a calm note, 1.35 none', rangeNote('factor', 1.7) !== null && rangeNote('factor', 1.35) === null)

// Pre-fill contract.
const q = (s: string) => new URLSearchParams(s)
const full = parsePrefill('factor-rate-to-apr', q('amount=250000&factor=1.25&months=9&freq=weekly&fee=3&revenue=90000&from=funding'))
check('pre-fill reads every published param', full.fromFunding && full.values.funding === '250000' && full.values.factor === '1.25' && full.values.termMonths === '9' && full.values.freq === 'weekly' && full.values.feePct === '3' && full.values.revenue === '90000')
check('pre-fill ignores junk and unknown params', Object.keys(parsePrefill('factor-rate-to-apr', q('amount=abc&factor=-1&freq=hourly&evil=1&months=1e9')).values).length <= 1)
check('pre-fill clamps to the field bounds', Number(parsePrefill('factor-rate-to-apr', q('factor=99')).values.factor) <= 2.5)

// Copy.
const c = getCalculator('factor-rate-to-apr')!
check('answer is one sentence-length line', words(c.answer) <= 30, String(words(c.answer)))
check('three how-to-use items, each 14 words or fewer', c.howToRead.length === 3 && c.howToRead.every(i => words(i) <= 14))
check('three FAQs, answers 45 words or fewer', c.faqs.length === 3 && c.faqs.every(f => words(f.answer) <= 45))
check('title fits the SEO budget', c.title.length <= 53, String(c.title.length))
const copy = JSON.stringify(c) + read('src/components/calculators/factor-rate-calculator.tsx') + read('src/app/calculators/[slug]/page.tsx')
check('no ROI or profit framing in the page or tool', !/\bROI\b|return on investment|pays for itself|expected profit|net gain/i.test(copy))
check('nothing about how Serve is paid or charges appears in the calculator copy', !/success fee|we get paid|we are paid|our fee|lenders pay us|commission|origination fee we/i.test(copy))

// Removed pages stay removed, and their old addresses land on the calculator.
check('the how-we-get-paid page is gone', !existsSync(new URL('../src/app/how-we-get-paid/page.tsx', import.meta.url)))
const config = read('next.config.ts')
check('/how-we-get-paid and the old calculator hub redirect permanently', /source: '\/how-we-get-paid', destination: '\/', permanent: true/.test(config) && /source: '\/calculators', destination: '\/calculators\/factor-rate-to-apr', permanent: true/.test(config))
check('every retired calculator slug redirects to the one calculator', ['alternative-funding-roi-calculator', 'merchant-cash-advance-roi-calculator', 'invoice-factoring-roi-calculator', 'bank-loan-vs-merchant-cash-advance-calculator', 'total-cost-of-a-loan', 'compare-offers', 'invoice-factoring-cost', 'will-the-money-pay-for-itself'].every(s => config.includes(`source: '/calculators/${s}', destination: '/calculators/factor-rate-to-apr'`)))
check('nothing links to how-we-get-paid', !/how-we-get-paid['"`/?]/.test(read('src/components/Footer.tsx') + read('src/app/sitemap.ts') + read('scripts/generate-last-updated.ts')))
check('the sitemap lists the calculator page only', read('src/app/sitemap.ts').includes('calculators.map') && !read('src/app/sitemap.ts').includes("'/calculators',"))

if (failures > 0) {
  console.error(`\n${failures} calculator check(s) failed.`)
  process.exit(1)
}
console.log('verify-calculators: all checks passed')
