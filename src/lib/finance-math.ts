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

/** The bounds the calculator fields enforce, in the units people type (percents as 12, not 0.12). */
export const FIELD_LIMITS = {
  maxAmount: MAX_AMOUNT,
  minTermMonths: 1,
  maxTermMonths: MAX_TERM_MONTHS,
  minFactor: 1,
  maxFactor: MAX_FACTOR,
  maxAprPct: MAX_APR * 100,
  maxFeePct: MAX_FEE * 100,
  maxFactoringFeePct: 20,
  minAdvancePct: 1,
  maxAdvancePct: 100,
  maxDays: 365,
  maxMarginPct: 100,
} as const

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

/** Level-payment total on a long loan (a mortgage). Not capped at the business-loan term limit. */
export function longLoanTotals(principal: number, apr: number, months: number): { payment: number; payback: number; cost: number } | null {
  if (!isNum(principal) || principal <= 0 || principal > MAX_AMOUNT) return null
  if (!isNum(apr) || apr < 0 || apr > MAX_APR) return null
  if (!isNum(months) || months < 1 || months > 600) return null
  const payment = annuityPayment(principal, apr, Math.round(months), 12)
  const payback = payment * Math.round(months)
  return { payment, payback, cost: payback - principal }
}

/** Rounds to the nearest thousand and formats, for "about $966,000" style copy. */
export const formatMoneyThousands = (n: number) => formatMoney(Math.round(n / 1000) * 1000)

/** Does the money pay for itself? Pure helpers. Revenue, margin and cost are all over the same term. */
export type PayoffScenario = 'planned' | 'lower-revenue' | 'late-payment'

export const REVENUE_HAIRCUT = 0.2
export const VERDICT_ROOM = 2
export const VERDICT_TIGHT = 1.25

export interface PayoffInput {
  amount: number
  termMonths: number
  /** Revenue this money unlocks over the term. */
  revenue: number
  /** Margin on that revenue as a decimal (0.2 = 20%). */
  margin: number
}

export interface ReferenceStructure {
  id: 'bank' | 'revenue' | 'advance'
  label: string
  detail: string
  apr?: number
  factor?: number
  freq: Frequency
}

/** Illustrative reference structures for learning. Not offers, quotes or anyone's pricing. */
export const REFERENCE_STRUCTURES: readonly ReferenceStructure[] = [
  { id: 'bank', label: 'Bank-style term loan', detail: '11% APR, paid monthly', apr: 0.11, freq: 'monthly' },
  { id: 'revenue', label: 'Revenue-based loan', detail: 'Factor 1.25, paid weekly', factor: 1.25, freq: 'weekly' },
  { id: 'advance', label: 'Cash advance', detail: 'Factor 1.35, paid daily', factor: 1.35, freq: 'daily' },
]

export interface YourOffer {
  pricing: 'factor' | 'apr'
  /** A factor (1.35) or a yearly rate as a decimal (0.24). */
  rate: number
  /** Upfront fee as a decimal share of the amount. */
  feePct?: number
}

export function checkPayoff(p: Partial<PayoffInput>): string | null {
  if (!isNum(p.amount) || p.amount <= 0 || p.amount > MAX_AMOUNT) return 'Enter the amount of money you need, greater than zero.'
  if (!isNum(p.termMonths) || p.termMonths < 1 || p.termMonths > MAX_TERM_MONTHS) {
    return `Enter a term between 1 and ${MAX_TERM_MONTHS} months.`
  }
  if (!isNum(p.revenue) || p.revenue <= 0 || p.revenue > MAX_AMOUNT) return 'Enter the revenue this money would unlock, greater than zero.'
  if (!isNum(p.margin) || p.margin < 0 || p.margin > 1) return 'Enter a margin between 0% and 100%.'
  return null
}

export function expectedProfit(revenue: number, margin: number): number | null {
  if (!isNum(revenue) || revenue < 0 || !isNum(margin) || margin < 0 || margin > 1) return null
  return revenue * margin
}

/** The margin at which profit exactly covers the cost: cost / revenue. */
export function breakEvenMargin(cost: number, revenue: number): number | null {
  if (!isNum(cost) || cost < 0 || !isNum(revenue) || revenue <= 0) return null
  return cost / revenue
}

/** Profit on the revenue minus the cost of the money. Negative when the money costs more than it earns. */
export function netGain(revenue: number, margin: number, cost: number): number | null {
  const profit = expectedProfit(revenue, margin)
  if (profit === null || !isNum(cost)) return null
  return profit - cost
}

/** The pressure test: the plan as made, a fifth less revenue, or a month's delay. Null for input it cannot price. */
export function applyScenario(input: PayoffInput, scenario: PayoffScenario): PayoffInput | null {
  if (checkPayoff(input) !== null) return null
  if (scenario === 'planned') return { ...input }
  if (scenario === 'lower-revenue') return { ...input, revenue: input.revenue * (1 - REVENUE_HAIRCUT) }
  if (scenario === 'late-payment') {
    const termMonths = input.termMonths + 1
    return termMonths > MAX_TERM_MONTHS ? null : { ...input, termMonths }
  }
  return null
}

export type VerdictLevel = 'room' | 'tight' | 'barely' | 'loses'

export interface PayoffVerdict {
  level: VerdictLevel
  text: string
}

/** How many times the profit covers the cost. Infinity when the money is free and the plan earns something. */
export function coverage(profit: number, cost: number): number | null {
  if (!isNum(profit) || !isNum(cost) || cost < 0) return null
  if (cost === 0) return profit > 0 ? Infinity : 1
  return profit / cost
}

export function payoffVerdict(profit: number, cost: number): PayoffVerdict | null {
  const c = coverage(profit, cost)
  if (c === null) return null
  const fall = Math.round((1 - 1 / c) * 100)
  if (c >= VERDICT_ROOM) {
    return { level: 'room', text: 'Pays for itself with room to spare. Profit could fall by half and still cover the cost.' }
  }
  if (c >= VERDICT_TIGHT) {
    return {
      level: 'tight',
      text: `Pays for itself, but a delay or a smaller order could erase the gain. Profit only has to fall by about ${fall}% to wipe it out.`,
    }
  }
  if (c >= 1) {
    return {
      level: 'barely',
      text: `Barely pays for itself. Profit only has to fall by about ${fall}% to wipe out the gain, so treat this as a coin flip.`,
    }
  }
  return {
    level: 'loses',
    text: `Costs more than it earns, by about ${formatMoney(cost - profit)}. Consider a smaller amount, a cheaper structure, or waiting.`,
  }
}

export interface StructureOutcome {
  id: string
  label: string
  detail: string
  cost: number
  netGain: number
  breakEvenMargin: number
  verdict: PayoffVerdict
}

export interface PayoffResult {
  scenario: PayoffScenario
  /** The input after the scenario was applied: this is what everything below is priced on. */
  input: PayoffInput
  profit: number
  structures: StructureOutcome[]
  offer: StructureOutcome | null
  costRange: { min: number; max: number }
  breakEvenRange: { min: number; max: number }
}

function outcomeFor(
  id: string,
  label: string,
  detail: string,
  input: PayoffInput,
  profit: number,
  pricing: Pick<OfferInput, 'factor' | 'apr' | 'feePct'>,
  freq: Frequency,
): StructureOutcome | null {
  const priced = priceOffer({ funding: input.amount, termMonths: input.termMonths, freq, ...pricing })
  if (!priced) return null
  const be = breakEvenMargin(priced.cost, input.revenue)
  const verdict = payoffVerdict(profit, priced.cost)
  if (be === null || !verdict) return null
  return { id, label, detail, cost: priced.cost, netGain: profit - priced.cost, breakEvenMargin: be, verdict }
}

/** Prices the same amount and term under each reference structure (and the visitor's own offer) against the plan. */
export function evaluatePayoff(
  base: PayoffInput,
  scenario: PayoffScenario = 'planned',
  offer: YourOffer | null = null,
): PayoffResult | null {
  const input = applyScenario(base, scenario)
  if (!input) return null
  const profit = expectedProfit(input.revenue, input.margin)
  if (profit === null) return null
  const structures: StructureOutcome[] = []
  for (const s of REFERENCE_STRUCTURES) {
    const o = outcomeFor(s.id, s.label, s.detail, input, profit, s.factor !== undefined ? { factor: s.factor } : { apr: s.apr }, s.freq)
    if (!o) return null
    structures.push(o)
  }
  let yours: StructureOutcome | null = null
  if (offer) {
    const fee = offer.feePct !== undefined ? { feePct: offer.feePct } : {}
    yours = outcomeFor(
      'offer',
      'The offer you have',
      offer.pricing === 'factor' ? `Factor ${offer.rate}` : `${+(offer.rate * 100).toFixed(2)}% APR, paid monthly`,
      input,
      profit,
      offer.pricing === 'factor' ? { factor: offer.rate, ...fee } : { apr: offer.rate, ...fee },
      offer.pricing === 'factor' ? 'daily' : 'monthly',
    )
  }
  const costs = structures.map(s => s.cost)
  const margins = structures.map(s => s.breakEvenMargin)
  return {
    scenario,
    input,
    profit,
    structures,
    offer: yours,
    costRange: { min: Math.min(...costs), max: Math.max(...costs) },
    breakEvenRange: { min: Math.min(...margins), max: Math.max(...margins) },
  }
}

/** Cost-only needs (payroll, a tax bill, a repair): no return to count, so only the cost of the money is priced. */
export interface CostOnlyInput {
  amount: number
  termMonths: number
  /** What the money protects, in dollars. Optional: zero or blank means none given. */
  protects?: number
}

export interface CostMetrics {
  /** Cost per dollar received. */
  perDollar: number
  perMonth: number
  /** Cost as a share of what the money protects, or null when nothing was given. */
  share: number | null
}

export function costMetrics(cost: number, received: number, months: number, protects?: number): CostMetrics | null {
  if (!isNum(cost) || cost < 0 || !isNum(received) || received <= 0 || !isNum(months) || months <= 0) return null
  const share = isNum(protects) && protects > 0 ? cost / protects : null
  return { perDollar: cost / received, perMonth: cost / months, share }
}

export function checkCostOnly(p: Partial<CostOnlyInput>): string | null {
  if (!isNum(p.amount) || p.amount <= 0 || p.amount > MAX_AMOUNT) return 'Enter the amount of money you need, greater than zero.'
  if (!isNum(p.termMonths) || p.termMonths < 1 || p.termMonths > MAX_TERM_MONTHS) {
    return `Enter a term between 1 and ${MAX_TERM_MONTHS} months.`
  }
  if (p.protects !== undefined && (!isNum(p.protects) || p.protects < 0 || p.protects > MAX_AMOUNT)) {
    return 'Enter what this protects as zero or more.'
  }
  return null
}

/** The stress test that still makes sense with no return: a month's delay. */
export function applyCostScenario(input: CostOnlyInput, scenario: PayoffScenario): CostOnlyInput | null {
  if (checkCostOnly(input) !== null) return null
  if (scenario !== 'late-payment') return { ...input }
  const termMonths = input.termMonths + 1
  return termMonths > MAX_TERM_MONTHS ? null : { ...input, termMonths }
}

export type CostChipLevel = 'lowest' | 'higher'

export interface CostOnlyStructure extends CostMetrics {
  id: string
  label: string
  detail: string
  cost: number
  chip: CostChipLevel
}

export interface CostOnlyResult {
  scenario: PayoffScenario
  input: CostOnlyInput
  structures: CostOnlyStructure[]
  offer: CostOnlyStructure | null
  costRange: { min: number; max: number }
  perDollarRange: { min: number; max: number }
  perMonthRange: { min: number; max: number }
  shareRange: { min: number; max: number } | null
}

function costOnlyFor(
  id: string,
  label: string,
  detail: string,
  input: CostOnlyInput,
  pricing: Pick<OfferInput, 'factor' | 'apr' | 'feePct'>,
  freq: Frequency,
): Omit<CostOnlyStructure, 'chip'> | null {
  const priced = priceOffer({ funding: input.amount, termMonths: input.termMonths, freq, ...pricing })
  if (!priced) return null
  const m = costMetrics(priced.cost, priced.net, input.termMonths, input.protects)
  return m ? { id, label, detail, cost: priced.cost, ...m } : null
}

/** Prices the same amount and term under each reference structure (and the visitor's own offer), cost only. */
export function evaluateCostOnly(
  base: CostOnlyInput,
  scenario: PayoffScenario = 'planned',
  offer: YourOffer | null = null,
): CostOnlyResult | null {
  const input = applyCostScenario(base, scenario)
  if (!input) return null
  const rows: Array<Omit<CostOnlyStructure, 'chip'>> = []
  for (const s of REFERENCE_STRUCTURES) {
    const r = costOnlyFor(s.id, s.label, s.detail, input, s.factor !== undefined ? { factor: s.factor } : { apr: s.apr }, s.freq)
    if (!r) return null
    rows.push(r)
  }
  const refCount = rows.length
  if (offer) {
    const fee = offer.feePct !== undefined ? { feePct: offer.feePct } : {}
    const yours = costOnlyFor(
      'offer',
      'The offer you have',
      offer.pricing === 'factor' ? `Factor ${offer.rate}` : `${+(offer.rate * 100).toFixed(2)}% APR, paid monthly`,
      input,
      offer.pricing === 'factor' ? { factor: offer.rate, ...fee } : { apr: offer.rate, ...fee },
      offer.pricing === 'factor' ? 'daily' : 'monthly',
    )
    if (yours) rows.push(yours)
  }
  const lowest = Math.min(...rows.map(r => r.cost))
  const all: CostOnlyStructure[] = rows.map(r => ({ ...r, chip: r.cost - lowest <= 1e-9 ? 'lowest' : 'higher' }))
  const refs = all.slice(0, refCount)
  const span = (xs: number[]) => ({ min: Math.min(...xs), max: Math.max(...xs) })
  return {
    scenario,
    input,
    structures: refs,
    offer: all.length > refCount ? all[refCount] : null,
    costRange: span(refs.map(r => r.cost)),
    perDollarRange: span(refs.map(r => r.perDollar)),
    perMonthRange: span(refs.map(r => r.perMonth)),
    shareRange: refs[0].share === null ? null : span(refs.map(r => r.share as number)),
  }
}

/** Interest-only cost of carrying a balance for `months` at a yearly rate: a revolving line, a bridge, stock on a shelf. */
export function revolvingCost(amount: number, apr: number, months: number): number | null {
  if (!isNum(amount) || amount <= 0 || amount > MAX_AMOUNT) return null
  if (!isNum(apr) || apr < 0 || apr > MAX_APR) return null
  if (!isNum(months) || months <= 0 || months > MAX_TERM_MONTHS) return null
  return amount * apr * (months / 12)
}

export interface PurchaseOrderInput {
  /** What your customer will pay for the order. */
  poValue: number
  /** The supplier's price as a decimal share of the order (0.7 = 70%). The lender pays this. */
  supplierPct: number
  feePctPer30: number
  /** Days from funding the supplier to being paid. */
  days: number
  /** Your other costs on the order, in dollars. */
  other?: number
}

export interface PurchaseOrderResult {
  funded: number
  fee: number
  /** The order less the supplier's price and your other costs, before the fee. */
  profit: number
  netGain: number
}

export function checkPurchaseOrder(p: Partial<PurchaseOrderInput>): string | null {
  if (!isNum(p.poValue) || p.poValue <= 0 || p.poValue > MAX_AMOUNT) return 'Enter the value of the purchase order, greater than zero.'
  if (!isNum(p.supplierPct) || p.supplierPct <= 0 || p.supplierPct >= 1) return 'Enter the supplier cost as a share of the order, between 1% and 99%.'
  if (!isNum(p.feePctPer30) || p.feePctPer30 < 0 || p.feePctPer30 > 0.2) return 'Enter a fee between 0% and 20% per 30 days.'
  if (!isNum(p.days) || p.days < 1 || p.days > 365) return 'Enter between 1 and 365 days until you are paid.'
  if (p.other !== undefined && (!isNum(p.other) || p.other < 0 || p.other > MAX_AMOUNT)) return 'Enter your other costs as zero or more.'
  return null
}

export function pricePurchaseOrder(p: PurchaseOrderInput): PurchaseOrderResult | null {
  if (checkPurchaseOrder(p) !== null) return null
  const funded = p.poValue * p.supplierPct
  const fee = funded * p.feePctPer30 * (p.days / 30)
  const profit = p.poValue - funded - (p.other ?? 0)
  return { funded, fee, profit, netGain: profit - fee }
}

/** Profit given up while money arrives `weeks` late: the plan's profit spread evenly over `horizonWeeks`. */
export function costOfWaiting(profit: number, horizonWeeks: number, weeks: number): number | null {
  if (!isNum(profit) || profit < 0 || !isNum(horizonWeeks) || horizonWeeks <= 0 || !isNum(weeks) || weeks < 0) return null
  return (profit / horizonWeeks) * weeks
}

/** Months until `monthlyProfit` has repaid `outlay`. Null when there is no profit to repay it with. */
export function paybackMonths(outlay: number, monthlyProfit: number): number | null {
  if (!isNum(outlay) || outlay < 0 || !isNum(monthlyProfit) || monthlyProfit <= 0) return null
  return outlay / monthlyProfit
}

export const MORTGAGE = { principal: 500000, apr: 0.05, years: 30 } as const

/** The opening example on the hub and the loan tool, computed so the figures cannot drift from the math. */
export function mortgageSentence(): string {
  const t = longLoanTotals(MORTGAGE.principal, MORTGAGE.apr, MORTGAGE.years * 12)
  if (!t) return ''
  return (
    `Buy a house with a ${formatMoney(MORTGAGE.principal)} mortgage over ${MORTGAGE.years} years at ${MORTGAGE.apr * 100}% and you pay back about ${formatMoneyThousands(t.payback)}. ` +
    `The extra, about ${formatMoneyThousands(t.cost)}, is the cost of the money.`
  )
}

export type OfferBadge = 'Cheapest per year' | 'Cheapest in total dollars' | 'Most cash today'

const APR_TIE = 0.0005
const DOLLAR_TIE = 1

/**
 * Badges for the compare tool. A measure is badged only when the priced offers genuinely differ on it, so
 * identical offers, or a single offer, earn no badge at all. Ties at the best value share it.
 */
export function offerBadges(results: ReadonlyArray<OfferResult | null>): OfferBadge[][] {
  const out: OfferBadge[][] = results.map(() => [])
  const valid = results.filter((r): r is OfferResult => r !== null)
  if (valid.length < 2) return out
  const measures: Array<[OfferBadge, (r: OfferResult) => number, boolean, number]> = [
    ['Cheapest per year', r => r.apr, true, APR_TIE],
    ['Cheapest in total dollars', r => r.cost, true, DOLLAR_TIE],
    ['Most cash today', r => r.net, false, DOLLAR_TIE],
  ]
  for (const [badge, pick, lowest, tie] of measures) {
    const values = valid.map(pick)
    const best = lowest ? Math.min(...values) : Math.max(...values)
    const worst = lowest ? Math.max(...values) : Math.min(...values)
    if (Math.abs(best - worst) <= tie) continue
    results.forEach((r, i) => {
      if (r && Math.abs(pick(r) - best) <= tie) out[i].push(badge)
    })
  }
  return out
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

const centsText = (x: number) => (x * 100 < 10 ? String(+(x * 100).toFixed(1)) : String(Math.round(x * 100)))

/** "3.2 cents", or "3.2–35 cents" across structures. */
export function formatCentsRange(min: number, max: number): string {
  const lo = centsText(min)
  const hi = centsText(max)
  return lo === hi ? `${lo} cents` : `${lo}–${hi} cents`
}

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
