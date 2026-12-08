/**
 * Cost-of-capital math for the /calculators tools. Pure, dependency-free.
 *
 * Ported from the Serve Quest game's tested finance.js (annuityPayment,
 * periodicRate, aprFromPayments, priceOffer, priceFactoring). Conventions:
 * daily = 252 business days, weekly = 52, monthly = 12; payments in the term
 * n = round(termMonths * perYear / 12); a factor-rate payment is
 * funding * factor / n; APR is the per-payment rate that discounts the payments
 * back to the cash actually received, times payments per year.
 *
 * Every pricing function returns null for input it cannot price honestly
 * (zero, negative, NaN, Infinity, out-of-range) so the screen never shows NaN.
 */

export type Frequency = 'daily' | 'weekly' | 'monthly'

export const PERIODS_PER_YEAR: Record<Frequency, number> = { daily: 252, weekly: 52, monthly: 12 }

export const FREQUENCY_LABEL: Record<Frequency, { adjective: string; unit: string }> = {
  daily: { adjective: 'daily', unit: 'day' },
  weekly: { adjective: 'weekly', unit: 'week' },
  monthly: { adjective: 'monthly', unit: 'month' },
}

const MAX_AMOUNT = 1e10
const MAX_TERM_MONTHS = 120
const MAX_FACTOR = 2.5
const MAX_APR = 3
const MAX_FEE = 0.3

const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)

export function periodsFor(termMonths: number, freq: Frequency): number {
  return Math.max(1, Math.round((termMonths * PERIODS_PER_YEAR[freq]) / 12))
}

export function annuityPayment(principal: number, annualRate: number, n: number, perYear: number): number {
  const r = annualRate / perYear
  if (r === 0) return principal / n
  return (principal * r) / (1 - Math.pow(1 + r, -n))
}

const presentValue = (payment: number, n: number, r: number) => (payment * (1 - Math.pow(1 + r, -n))) / r

/** Per-payment rate at which `n` level payments are worth `netFunding` today. */
export function periodicRate(netFunding: number, payment: number, n: number): number {
  if (payment * n <= netFunding) return 0
  let lo = 0
  let hi = 1
  while (presentValue(payment, n, hi) > netFunding && hi < 1e6) hi *= 2
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2
    if (presentValue(payment, n, mid) > netFunding) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

export function aprFromPayments(netFunding: number, payment: number, n: number, perYear: number): number {
  return periodicRate(netFunding, payment, n) * perYear
}

export interface OfferInput {
  funding: number
  /** Payback multiplier, e.g. 1.35. Set this OR `apr`. */
  factor?: number
  /** Yearly rate as a decimal (0.24 = 24%). Set this OR `factor`. */
  apr?: number
  /** Upfront fee as a decimal share of the advance, taken out of the cash received. */
  feePct?: number
  termMonths: number
  freq: Frequency
  monthlyRevenue?: number
}

export interface OfferResult {
  funding: number
  net: number
  fee: number
  payback: number
  /** Everything repaid beyond the cash received (interest plus fee). */
  cost: number
  /** Repayment beyond the amount borrowed, fee excluded. */
  interest: number
  payment: number
  payments: number
  freq: Frequency
  termMonths: number
  apr: number
  centsPerDollar: number
  monthlyOutflow: number
  pctOfRevenue: number | null
}

/** A plain-language reason the offer cannot be priced, or null when it can. */
export function checkOffer(o: Partial<OfferInput>): string | null {
  if (!isNum(o.funding) || o.funding <= 0 || o.funding > MAX_AMOUNT) return 'Enter an amount greater than zero.'
  if (!isNum(o.termMonths) || o.termMonths < 1 || o.termMonths > MAX_TERM_MONTHS) {
    return `Enter a term between 1 and ${MAX_TERM_MONTHS} months.`
  }
  if (o.freq !== 'daily' && o.freq !== 'weekly' && o.freq !== 'monthly') return 'Choose how often you repay.'
  if (o.factor !== undefined) {
    if (!isNum(o.factor) || o.factor < 1 || o.factor > MAX_FACTOR) {
      return `Enter a factor rate between 1.00 and ${MAX_FACTOR.toFixed(2)}.`
    }
  } else if (o.apr !== undefined) {
    if (!isNum(o.apr) || o.apr < 0 || o.apr > MAX_APR) return `Enter a yearly rate between 0% and ${MAX_APR * 100}%.`
  } else {
    return 'Enter a factor rate or a yearly rate.'
  }
  if (o.feePct !== undefined && (!isNum(o.feePct) || o.feePct < 0 || o.feePct > MAX_FEE)) {
    return `Enter an upfront fee between 0% and ${MAX_FEE * 100}%.`
  }
  return null
}

export function priceOffer(o: OfferInput): OfferResult | null {
  if (checkOffer(o) !== null) return null
  const { funding, termMonths, freq } = o
  const feePct = o.feePct ?? 0
  const perYear = PERIODS_PER_YEAR[freq]
  const n = periodsFor(termMonths, freq)
  const payment =
    o.factor !== undefined ? (funding * o.factor) / n : annuityPayment(funding, o.apr as number, n, perYear)
  const payback = payment * n
  const fee = funding * feePct
  const net = funding - fee
  const monthlyOutflow = (payment * perYear) / 12
  const revenue = isNum(o.monthlyRevenue) && o.monthlyRevenue > 0 ? o.monthlyRevenue : null
  return {
    funding,
    net,
    fee,
    payback,
    cost: payback - net,
    interest: payback - funding,
    payment,
    payments: n,
    freq,
    termMonths,
    apr: aprFromPayments(net, payment, n, perYear),
    centsPerDollar: (payback - net) / net,
    monthlyOutflow,
    pctOfRevenue: revenue ? monthlyOutflow / revenue : null,
  }
}

export interface FactoringInput {
  invoice: number
  advancePct: number
  feePctPer30: number
  daysOpen: number
}

export interface FactoringResult {
  invoice: number
  advance: number
  fee: number
  rebate: number
  /** Annualized: fee / advance, scaled from `daysOpen` to 365 days. Simple, not compounded. */
  apr: number
  centsPerDollar: number
}

export function checkFactoring(f: Partial<FactoringInput>): string | null {
  if (!isNum(f.invoice) || f.invoice <= 0 || f.invoice > MAX_AMOUNT) return 'Enter an invoice amount greater than zero.'
  if (!isNum(f.advancePct) || f.advancePct <= 0 || f.advancePct > 1) return 'Enter an advance between 1% and 100%.'
  if (!isNum(f.feePctPer30) || f.feePctPer30 < 0 || f.feePctPer30 > 0.2) return 'Enter a fee between 0% and 20% per 30 days.'
  if (!isNum(f.daysOpen) || f.daysOpen < 1 || f.daysOpen > 365) return 'Enter between 1 and 365 days until your customer pays.'
  if (f.advancePct + f.feePctPer30 * (f.daysOpen / 30) > 1) {
    return 'At these numbers the fee would use up the whole reserve. Check the fee and the days.'
  }
  return null
}

export function priceFactoring(f: FactoringInput): FactoringResult | null {
  if (checkFactoring(f) !== null) return null
  const advance = f.invoice * f.advancePct
  const fee = f.invoice * f.feePctPer30 * (f.daysOpen / 30)
  return {
    invoice: f.invoice,
    advance,
    fee,
    rebate: f.invoice - advance - fee,
    apr: (fee / advance) * (365 / f.daysOpen),
    centsPerDollar: fee / advance,
  }
}

/** Amount of financing the visitor is weighing, mapped onto the Discover form's first question. */
const FUNDING_BUCKETS: ReadonlyArray<{ min: number; option: string }> = [
  { min: 10_000_000, option: '$10MM+' },
  { min: 5_000_000, option: '$5MM-$10MM' },
  { min: 1_000_000, option: '$1MM-$5MM' },
  { min: 500_000, option: '$500K-$1MM' },
  { min: 250_000, option: '$250K-$500K' },
  { min: 100_000, option: '$100K-$250K' },
]

export const FUNDING_BUCKET_OPTIONS: readonly string[] = FUNDING_BUCKETS.map(b => b.option)

/** The matching funding_amount option, or null below $100K (or for anything unusable). */
export function fundingBucket(amount: number | null | undefined): string | null {
  if (!isNum(amount)) return null
  return FUNDING_BUCKETS.find(b => amount >= b.min)?.option ?? null
}

export function discoverHref(slug: string, amount?: number | null): string {
  const params = new URLSearchParams({ source: `calculator-${slug}` })
  const bucket = fundingBucket(amount)
  if (bucket) params.set('funding_amount', bucket)
  return `/discover?${params.toString()}`
}

/** Parses what a person types ("$250,000", "1.35", "12%"). NaN when blank or unreadable. */
export function parseNumber(raw: string): number {
  const cleaned = raw.replace(/[^0-9.\-]/g, '')
  if (cleaned === '' || cleaned === '-' || cleaned === '.') return NaN
  return Number(cleaned)
}

const usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const usd2 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const formatMoney = (n: number) => usd0.format(Math.round(n))
export const formatMoneyCents = (n: number) => usd2.format(n)

/** Whole percent above 100, one decimal otherwise. */
export function formatApr(rate: number): string {
  const p = rate * 100
  return p > 100 ? `${Math.round(p).toLocaleString('en-US')}%` : `${p.toFixed(1)}%`
}

export const formatPct = (rate: number, digits = 0) => `${(rate * 100).toFixed(digits)}%`

export const formatCentsPerDollar = (x: number) => `${Math.round(x * 100)} cents`

/** The plain-English summary shown under the factor-rate result. */
export function factorRateSentence(r: OfferResult): string {
  const unit = FREQUENCY_LABEL[r.freq].unit
  const why =
    r.payments > 1
      ? `Because you repay a little every ${unit}, the money you actually hold shrinks`
      : 'Because you hold the money for only a short time'
  return (
    `You receive ${formatMoney(r.net)} today and repay ${formatMoney(r.payback)}. ` +
    `The extra ${formatMoney(r.cost)} is the cost of the money: about ${Math.round(r.centsPerDollar * 100)} cents for every dollar. ` +
    `${why}, so the yearly rate is about ${formatApr(r.apr)}.`
  )
}

export function loanSentence(r: OfferResult): string {
  const head =
    r.fee > 0
      ? `You borrow ${formatMoney(r.funding)}, receive ${formatMoney(r.net)} after the fee, and repay about ${formatMoney(r.payback)} over the life of the loan.`
      : `You borrow ${formatMoney(r.funding)} and repay about ${formatMoney(r.payback)} over the life of the loan.`
  return `${head} The extra ${formatMoney(r.cost)} is the cost of the money.`
}

export function factoringSentence(r: FactoringResult, daysOpen: number): string {
  return (
    `You receive ${formatMoney(r.advance)} today. When your customer pays, the factor keeps a ${formatMoney(r.fee)} fee and sends back the ${formatMoney(r.rebate)} reserve. ` +
    `Held for ${daysOpen} ${daysOpen === 1 ? 'day' : 'days'}, that fee works out to about ${formatApr(r.apr)} a year on the money you received.`
  )
}
