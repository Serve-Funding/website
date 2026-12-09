/**
 * Cost models for the per-product ROI calculators. Pure and dependency-free (finance-math only).
 * Every model answers the same question, "will the profit this money earns beat what it costs?",
 * and returns a plain-language problem string for input it cannot price, never NaN.
 */

import type { RangeKey } from '@/data/calculator-ranges'
import { buildSummary, SUMMARY_MAX } from '@/lib/calculator-context'
import {
  checkOffer,
  costMetrics,
  costOfWaiting,
  formatApr,
  formatMoney,
  formatMoneyCents,
  formatPct,
  paybackMonths,
  payoffVerdict,
  priceFactoring,
  priceOffer,
  pricePurchaseOrder,
  revolvingCost,
  type PayoffVerdict,
} from '@/lib/finance-math'

export interface RoiNumberField {
  kind: 'number'
  id: string
  /** URL pre-fill parameter. A published contract: never rename. */
  param: string
  label: string
  group: 'numbers' | 'deal'
  prefix?: string
  suffix?: string
  range?: RangeKey
  hint?: string
  min: number
  max: number
  /** Optional fields may be left blank (read as zero) and may be zero. */
  optional?: boolean
  /** Revenue and margin: hidden when the situation is a must-pay need with no return to count. */
  returnOnly?: boolean
  default: string
}

export interface RoiSelectField {
  kind: 'select'
  id: string
  param: string
  label: string
  group: 'numbers' | 'deal'
  options: ReadonlyArray<{ value: string; label: string }>
  default: string
}

export type RoiField = RoiNumberField | RoiSelectField

export interface RoiScenario {
  id: string
  label: string
  /** Multiply these fields. */
  scale?: Record<string, number>
  /** Add to these fields. */
  add?: Record<string, number>
}

export type RoiMode = 'return' | 'cost-only'

export interface RoiSituation {
  id: string
  label: string
  /** One line, 14 words or fewer. */
  description: string
  /** 'cost-only' is a must-pay need (payroll, a tax bill, a repair): only the cost of the money is shown. */
  mode: RoiMode
  /** Cost-only: what the money protects, in dollars. Blank for none. */
  protects?: string
  values: Record<string, string>
}

/** The one-line copy the tools and pages share. Pinned in scripts/verify-calculators.ts. */
export const ASSUMPTION_LINE = 'Assumes you would not earn this profit without the money.'
export const ASSUMPTION_METHOD = 'If you would earn it anyway, only the extra profit counts.'
export const FEES_METHOD = 'Fees come out of the cash you receive, so they raise the real rate.'
/** The two kinds of need, as the label on each row of example chips. */
export const SITUATION_GROUP: Record<RoiMode, string> = { return: 'To grow:', 'cost-only': 'To fix a problem:' }
export const COST_ONLY_LINE = 'This need has no profit to calculate. Only the cost matters.'
const SUMMARY_ASSUMPTION = 'assumes no profit without the money'

export interface RoiDetail {
  label: string
  value: string
}

export interface RoiOutcome {
  profit: number
  /** The cost of the money, as shown. */
  cost: number
  /** What the profit has to cover for the verdict: the cost, plus anything else the model counts against it. */
  verdictCost: number
  netGain: number
  verdict: PayoffVerdict
  breakEven: string
  details: RoiDetail[]
  extra?: { label: string; value: string; sub?: string }
  /** Plain figures for the one-line summary: the inputs, in words. */
  facts: string
}

/** A must-pay run: the cost of the money and what it comes to, with no profit, break-even or verdict. */
export interface CostOnlyOutcome {
  mode: 'cost-only'
  cost: number
  /** The cash you receive, after any fees. */
  received: number
  months: number
  /** Cost per dollar received. */
  perDollar: number
  perMonth: number
  protects: number | null
  /** Cost as a share of what it protects. */
  share: number | null
  details: RoiDetail[]
  facts: string
}

export type RoiModel = (n: Record<string, number>, s: Record<string, string>, mode: RoiMode) => RoiOutcome | CostOnlyOutcome | string

export type RoiValues = { numbers: Record<string, number>; selects: Record<string, string> }

const finite = (x: number) => Number.isFinite(x)

function checkEarnings(n: Record<string, number>, yearly = false): string | null {
  if (!finite(n.revenue) || n.revenue <= 0) {
    return yearly ? 'Enter the revenue this brings in each year, greater than zero.' : 'Enter the revenue this money brings in, greater than zero.'
  }
  if (!finite(n.margin) || n.margin < 0 || n.margin > 100) return 'Enter a margin between 0% and 100%.'
  return null
}

function checkAmount(n: Record<string, number>, what: string): string | null {
  if (!finite(n.amount) || n.amount <= 0) return `Enter ${what}, greater than zero.`
  return null
}

function checkRate(n: Record<string, number>, max = 300): string | null {
  if (!finite(n.apr) || n.apr < 0 || n.apr > max) return `Enter a yearly rate between 0% and ${max}%.`
  return null
}

function checkMonths(n: Record<string, number>, what = 'months'): string | null {
  if (!finite(n.months) || n.months < 1 || n.months > 120) return `Enter ${what} between 1 and 120.`
  return null
}

const breakEvenLine = (cost: number, revenue: number, margin: number) =>
  `Break-even margin: ${formatPct(cost / revenue, 1)}. Your plan assumes ${+margin.toFixed(2)}%.`

function outcome(parts: Omit<RoiOutcome, 'verdict' | 'netGain'> & { netGain?: number }): RoiOutcome | string {
  const verdict = payoffVerdict(parts.profit, parts.verdictCost)
  if (!verdict) return 'These numbers cannot be priced. Check the amounts.'
  return { ...parts, netGain: parts.netGain ?? parts.profit - parts.cost, verdict }
}

const plain = (n: number) => String(+n.toFixed(4))

interface CostParts {
  received: number
  months: number
  /** "$80,000 for 3 months": the lead of the cost-only summary. */
  lead: string
}

/** The return-mode outcome, or the cost-only one built from the same cost. */
function finish(mode: RoiMode, n: Record<string, number>, parts: Parameters<typeof outcome>[0], c: CostParts): RoiOutcome | CostOnlyOutcome | string {
  if (mode === 'return') return outcome(parts)
  const m = costMetrics(parts.cost, c.received, c.months, n.protects)
  if (!m) return 'These numbers cannot be priced. Check the amounts.'
  const protects = n.protects > 0 ? n.protects : null
  return {
    mode: 'cost-only',
    cost: parts.cost,
    received: c.received,
    months: c.months,
    perDollar: m.perDollar,
    perMonth: m.perMonth,
    protects,
    share: m.share,
    details: parts.details.filter(d => d.label !== 'Cost per month'),
    facts: `${c.lead}${protects ? `, protects ${formatMoney(protects)}` : ''}`,
  }
}

const earnings = (mode: RoiMode, n: Record<string, number>, yearly = false) => (mode === 'return' ? checkEarnings(n, yearly) : null)
const earned = (mode: RoiMode, n: Record<string, number>) => (mode === 'return' ? (n.revenue * n.margin) / 100 : 0)
const months = (n: number) => `${plain(n)} month${n === 1 ? '' : 's'}`
const feeError = 'Enter a fee between 0% and 30%.'
const badFee = (n: Record<string, number>) => n.fee < 0 || n.fee > 30

function factorModel(freqOf: (s: Record<string, string>) => 'daily' | 'weekly' | 'monthly', noun: string): RoiModel {
  return (n, s, mode) => {
    const problem = checkAmount(n, 'the amount you receive') ?? earnings(mode, n)
    if (problem) return problem
    const freq = freqOf(s)
    const input = {
      funding: n.amount,
      factor: n.factor,
      feePct: (n.fee || 0) / 100,
      termMonths: n.months,
      freq,
    }
    const offerProblem = checkOffer(input)
    if (offerProblem) return offerProblem
    const priced = priceOffer(input)
    if (!priced) return 'These numbers cannot be priced. Check the factor and the term.'
    const profit = earned(mode, n)
    const details: RoiDetail[] = [
      { label: 'You receive', value: formatMoney(priced.net) },
      { label: 'You repay', value: formatMoney(priced.payback) },
      { label: `${freq[0].toUpperCase()}${freq.slice(1)} payment`, value: formatMoneyCents(priced.payment) },
      { label: 'Estimated APR', value: formatApr(priced.apr) },
    ]
    return finish(
      mode,
      n,
      {
        profit,
        cost: priced.cost,
        verdictCost: priced.cost,
        breakEven: breakEvenLine(priced.cost, n.revenue, n.margin),
        details,
        facts: `${formatMoney(n.amount)} ${noun}, ${plain(n.factor)} factor over ${plain(n.months)} months, expects ${formatMoney(n.revenue)} revenue at ${plain(n.margin)}% margin`,
      },
      { received: priced.net, months: n.months, lead: `${formatMoney(n.amount)} ${noun}, ${plain(n.factor)} factor for ${months(n.months)}` },
    )
  }
}

const revolvingModel: RoiModel = (n, _s, mode) => {
  const problem = checkAmount(n, 'the amount you draw') ?? checkRate(n, 300) ?? checkMonths(n, 'the months drawn') ?? earnings(mode, n)
  if (problem) return problem
  if (badFee(n)) return feeError
  const interest = revolvingCost(n.amount, n.apr / 100, n.months)
  if (interest === null) return 'These numbers cannot be priced. Check the rate and the months.'
  const fee = (n.amount * (n.fee || 0)) / 100
  const cost = interest + fee
  const profit = earned(mode, n)
  const details: RoiDetail[] = []
  if (fee > 0) details.push({ label: 'You receive', value: formatMoney(n.amount - fee) })
  details.push({ label: 'Interest', value: formatMoney(interest) })
  if (fee > 0) details.push({ label: 'Fees', value: formatMoney(fee) })
  details.push({ label: 'Cost per month', value: formatMoney(cost / n.months) })
  return finish(
    mode,
    n,
    {
      profit,
      cost,
      verdictCost: cost,
      breakEven: breakEvenLine(cost, n.revenue, n.margin),
      details,
      facts: `${formatMoney(n.amount)} drawn at ${plain(n.apr)}% for ${plain(n.months)} months, expects ${formatMoney(n.revenue)} revenue at ${plain(n.margin)}% margin`,
    },
    { received: n.amount - fee, months: n.months, lead: `${formatMoney(n.amount)} drawn at ${plain(n.apr)}% for ${months(n.months)}` },
  )
}

const MCA: RoiModel = factorModel(() => 'daily', 'advance')

const RBF: RoiModel = factorModel(s => (s.freq === 'monthly' ? 'monthly' : 'weekly'), 'of financing')

const FACTORING: RoiModel = (n, _s, mode) => {
  const problem = checkAmount(n, 'the invoice amount') ?? earnings(mode, n)
  if (problem) return problem
  const priced = priceFactoring({ invoice: n.amount, advancePct: n.advance / 100, feePctPer30: n.fee / 100, daysOpen: n.days })
  if (!priced) {
    if (!(n.advance > 0 && n.advance <= 100)) return 'Enter an advance between 1% and 100%.'
    if (!(n.fee >= 0 && n.fee <= 20)) return 'Enter a fee between 0% and 20% per 30 days.'
    if (!(n.days >= 1 && n.days <= 365)) return 'Enter between 1 and 365 days until your customer pays.'
    return 'At these numbers the fee would use up the whole reserve. Check the fee and the days.'
  }
  return finish(
    mode,
    n,
    {
      profit: earned(mode, n),
      cost: priced.fee,
      verdictCost: priced.fee,
      breakEven: breakEvenLine(priced.fee, n.revenue, n.margin),
      details: [
        { label: 'Cash today', value: formatMoney(priced.advance) },
        { label: 'Fee', value: formatMoney(priced.fee) },
        { label: 'Reserve returned later', value: formatMoney(priced.rebate) },
        { label: 'Fee as a yearly rate', value: formatApr(priced.apr) },
      ],
      facts: `${formatMoney(n.amount)} invoice, ${plain(n.advance)}% advance, ${plain(n.fee)}% per 30 days, paid in ${plain(n.days)} days, early cash unlocks ${formatMoney(n.revenue)} revenue at ${plain(n.margin)}% margin`,
    },
    { received: priced.advance, months: n.days / 30, lead: `${formatMoney(priced.advance)} advanced on a ${formatMoney(n.amount)} invoice for ${plain(n.days)} days` },
  )
}

const ABL: RoiModel = revolvingModel

const LINE_OF_CREDIT: RoiModel = revolvingModel

const EQUIPMENT: RoiModel = (n, _s, mode) => {
  const problem = checkAmount(n, 'the equipment price') ?? checkRate(n, 100) ?? checkMonths(n, 'a term')
  if (problem) return problem
  if (mode === 'return') {
    if (!finite(n.revenue) || n.revenue <= 0) return 'Enter the extra revenue per month, greater than zero.'
    if (!finite(n.margin) || n.margin < 0 || n.margin > 100) return 'Enter a margin between 0% and 100%.'
  }
  const down = n.down || 0
  if (down < 0 || down >= n.amount) return 'Enter a down payment below the equipment price.'
  if (badFee(n)) return feeError
  const priced = priceOffer({ funding: n.amount - down, apr: n.apr / 100, feePct: (n.fee || 0) / 100, termMonths: n.months, freq: 'monthly' })
  if (!priced) return 'These numbers cannot be priced. Check the rate and the term.'
  const outlay = n.amount + priced.cost
  const monthlyProfit = earned(mode, n)
  const profit = monthlyProfit * n.months
  const payback = paybackMonths(outlay, monthlyProfit)
  const details: RoiDetail[] = [
    { label: 'Monthly payment', value: formatMoneyCents(priced.payment) },
    { label: 'Interest', value: formatMoney(priced.interest) },
  ]
  if (priced.fee > 0) details.push({ label: 'Fees', value: formatMoney(priced.fee) })
  details.push({ label: priced.fee > 0 ? 'Price, interest and fees' : 'Price plus interest', value: formatMoney(outlay) })
  return finish(
    mode,
    n,
    {
      profit,
      cost: priced.cost,
      verdictCost: outlay,
      netGain: profit - outlay,
      breakEven: `Break-even margin: ${formatPct(outlay / (n.revenue * n.months), 1)}. Your plan assumes ${plain(n.margin)}%.`,
      details,
      extra:
        payback === null
          ? { label: 'Payback period', value: 'None', sub: 'No profit to repay it with.' }
          : {
              label: 'Payback period',
              value: `${Math.max(1, Math.round(payback))} months`,
              sub: payback > n.months ? 'Longer than the loan term.' : 'Within the loan term.',
            },
      facts: `${formatMoney(n.amount)} equipment${down > 0 ? ` with ${formatMoney(down)} down` : ''} at ${plain(n.apr)}% over ${plain(n.months)} months, adds ${formatMoney(n.revenue)} a month at ${plain(n.margin)}% margin`,
    },
    { received: priced.net, months: n.months, lead: `${formatMoney(n.amount)} equipment at ${plain(n.apr)}% for ${months(n.months)}` },
  )
}

const PURCHASE_ORDER: RoiModel = (n, _s, mode) => {
  const problem = checkAmount(n, 'the purchase order value')
  if (problem) return problem
  const input = { poValue: n.amount, supplierPct: n.supplier / 100, feePctPer30: n.fee / 100, days: n.days, other: n.other || 0 }
  const priced = pricePurchaseOrder(input)
  if (!priced) {
    if (!(n.supplier >= 1 && n.supplier <= 99)) return 'Enter the supplier cost as a share of the order, between 1% and 99%.'
    if (!(n.fee >= 0 && n.fee <= 20)) return 'Enter a fee between 0% and 20% per 30 days.'
    if (!(n.days >= 1 && n.days <= 365)) return 'Enter between 1 and 365 days until you are paid.'
    return 'Enter your other costs as zero or more.'
  }
  if (mode === 'return' && priced.profit <= 0) return 'The order earns nothing after the supplier and your other costs. Check those figures.'
  return finish(
    mode,
    n,
    {
      profit: priced.profit,
      cost: priced.fee,
      verdictCost: priced.fee,
      breakEven: `The fee takes ${formatPct(priced.fee / priced.profit, 0)} of the order's profit.`,
      details: [
        { label: 'The lender pays your supplier', value: formatMoney(priced.funded) },
        { label: 'Fee', value: formatMoney(priced.fee) },
        { label: 'Fee as a share of the order', value: formatPct(priced.fee / n.amount, 1) },
      ],
      facts: `${formatMoney(n.amount)} purchase order, supplier cost ${plain(n.supplier)}%, ${plain(n.fee)}% per 30 days for ${plain(n.days)} days`,
    },
    { received: priced.funded, months: n.days / 30, lead: `${formatMoney(priced.funded)} funded for ${plain(n.days)} days` },
  )
}

const BRIDGE: RoiModel = (n, _s, mode) => {
  const problem = checkAmount(n, 'the bridge amount') ?? checkRate(n, 300) ?? checkMonths(n, 'the months to the takeout') ?? earnings(mode, n)
  if (problem) return problem
  const points = n.points || 0
  if (points < 0 || points > 10) return 'Enter points between 0 and 10.'
  if (badFee(n)) return feeError
  const interest = revolvingCost(n.amount, n.apr / 100, n.months)
  if (interest === null) return 'These numbers cannot be priced. Check the rate and the months.'
  const pointsCost = (n.amount * points) / 100
  const fee = (n.amount * (n.fee || 0)) / 100
  const cost = interest + pointsCost + fee
  const details: RoiDetail[] = [
    { label: 'Interest', value: formatMoney(interest) },
    { label: 'Points', value: formatMoney(pointsCost) },
  ]
  if (fee > 0) details.push({ label: 'Fees', value: formatMoney(fee) })
  details.push({ label: 'Cost per month', value: formatMoney(cost / n.months) })
  return finish(
    mode,
    n,
    {
      profit: earned(mode, n),
      cost,
      verdictCost: cost,
      breakEven: breakEvenLine(cost, n.revenue, n.margin),
      details,
      facts: `${formatMoney(n.amount)} bridge at ${plain(n.apr)}%${points > 0 ? ` and ${plain(points)} points` : ''} for ${plain(n.months)} months, the deal brings in ${formatMoney(n.revenue)} at ${plain(n.margin)}% margin`,
    },
    { received: n.amount - pointsCost - fee, months: n.months, lead: `${formatMoney(n.amount)} bridge at ${plain(n.apr)}% for ${months(n.months)}` },
  )
}

const SBA_MONTHS = 120
const SBA_WEEKS = 520

const SBA: RoiModel = (n, _s, mode) => {
  const problem = checkAmount(n, 'the loan amount') ?? checkRate(n, 100) ?? earnings(mode, n, true)
  if (problem) return problem
  const wait = n.wait || 0
  if (wait < 0 || wait > 104) return 'Enter the extra weeks between 0 and 104.'
  const priced = priceOffer({ funding: n.amount, apr: n.apr / 100, feePct: (n.fee || 0) / 100, termMonths: SBA_MONTHS, freq: 'monthly' })
  if (!priced) return 'These numbers cannot be priced. Check the rate and the fee.'
  const profit = mode === 'return' ? ((n.revenue * n.margin) / 100) * (SBA_MONTHS / 12) : 0
  const waiting = mode === 'return' ? costOfWaiting(profit, SBA_WEEKS, wait) : 0
  if (waiting === null) return 'These numbers cannot be priced. Check the revenue and the weeks.'
  const cost = priced.cost
  return finish(
    mode,
    n,
    {
      profit,
      cost,
      verdictCost: cost + waiting,
      netGain: profit - cost - waiting,
      breakEven: `Break-even margin: ${formatPct((cost + waiting) / (n.revenue * (SBA_MONTHS / 12)), 1)}. Your plan assumes ${plain(n.margin)}%.`,
      details: [
        { label: 'Monthly payment', value: formatMoneyCents(priced.payment) },
        { label: 'Interest and fees', value: formatMoney(cost) },
        { label: 'Total repaid', value: formatMoney(priced.payback) },
      ],
      extra:
        wait > 0
          ? { label: 'Cost of waiting', value: formatMoney(waiting), sub: `Profit given up while it takes ${plain(wait)} extra weeks.` }
          : undefined,
      facts: `${formatMoney(n.amount)} SBA loan at ${plain(n.apr)}% over 10 years, expects ${formatMoney(n.revenue)} a year at ${plain(n.margin)}% margin${wait > 0 ? `, ${plain(wait)} extra weeks to arrive` : ''}`,
    },
    { received: priced.net, months: SBA_MONTHS, lead: `${formatMoney(n.amount)} SBA loan at ${plain(n.apr)}% for 10 years` },
  )
}

const INVENTORY: RoiModel = (n, _s, mode) => {
  const problem = checkAmount(n, 'the inventory purchase') ?? checkRate(n, 300) ?? earnings(mode, n)
  if (problem) return problem
  if (!finite(n.days) || n.days < 1 || n.days > 365) return 'Enter between 1 and 365 days to sell through.'
  if (badFee(n)) return feeError
  const interest = revolvingCost(n.amount, n.apr / 100, (n.days / 365) * 12)
  if (interest === null) return 'These numbers cannot be priced. Check the rate and the days.'
  const fee = (n.amount * (n.fee || 0)) / 100
  const cost = interest + fee
  const details: RoiDetail[] = []
  if (fee > 0) details.push({ label: 'You receive', value: formatMoney(n.amount - fee) })
  details.push({ label: 'Interest while it sits', value: formatMoney(interest) })
  if (fee > 0) details.push({ label: 'Fees', value: formatMoney(fee) })
  details.push({ label: 'Cost per day', value: formatMoneyCents(cost / n.days) })
  return finish(
    mode,
    n,
    {
      profit: earned(mode, n),
      cost,
      verdictCost: cost,
      breakEven: breakEvenLine(cost, n.revenue, n.margin),
      details,
      facts: `${formatMoney(n.amount)} of inventory at ${plain(n.apr)}% for ${plain(n.days)} days to sell, sells for ${formatMoney(n.revenue)} at ${plain(n.margin)}% margin`,
    },
    { received: n.amount - fee, months: (n.days / 365) * 12, lead: `${formatMoney(n.amount)} of inventory at ${plain(n.apr)}% for ${plain(n.days)} days` },
  )
}

export const MODELS = {
  'merchant-cash-advance-roi-calculator': MCA,
  'revenue-based-financing-roi-calculator': RBF,
  'invoice-factoring-roi-calculator': FACTORING,
  'asset-based-lending-roi-calculator': ABL,
  'equipment-financing-roi-calculator': EQUIPMENT,
  'purchase-order-financing-roi-calculator': PURCHASE_ORDER,
  'bridge-loan-roi-calculator': BRIDGE,
  'sba-loan-roi-calculator': SBA,
  'business-line-of-credit-roi-calculator': LINE_OF_CREDIT,
  'inventory-financing-roi-calculator': INVENTORY,
} as const satisfies Record<string, RoiModel>

export type RoiSlug = keyof typeof MODELS

export const ROI_SLUGS = Object.keys(MODELS) as RoiSlug[]

/** Reads what a person typed. A blank optional field is zero; a blank required field is NaN. */
export function readValues(fields: readonly RoiField[], raw: Record<string, string>): RoiValues {
  const numbers: Record<string, number> = {}
  const selects: Record<string, string> = {}
  for (const f of fields) {
    const text = raw[f.id] ?? f.default
    if (f.kind === 'select') {
      selects[f.id] = f.options.some(o => o.value === text) ? text : f.default
      continue
    }
    const cleaned = text.replace(/[^0-9.\-]/g, '')
    if (cleaned === '' || cleaned === '-' || cleaned === '.') numbers[f.id] = f.optional ? 0 : NaN
    else numbers[f.id] = Number(cleaned)
  }
  return { numbers, selects }
}

export function applyRoiScenario(values: RoiValues, scenario: RoiScenario | undefined): RoiValues {
  if (!scenario) return values
  const numbers = { ...values.numbers }
  for (const [id, k] of Object.entries(scenario.scale ?? {})) if (id in numbers) numbers[id] = numbers[id] * k
  for (const [id, d] of Object.entries(scenario.add ?? {})) if (id in numbers) numbers[id] = numbers[id] + d
  return { numbers, selects: values.selects }
}

export function runRoi(
  slug: RoiSlug,
  fields: readonly RoiField[],
  raw: Record<string, string>,
  scenario?: RoiScenario,
): RoiOutcome | string {
  const values = applyRoiScenario(readValues(fields, raw), scenario)
  const out = MODELS[slug](values.numbers, values.selects, 'return')
  return typeof out !== 'string' && 'mode' in out ? 'These numbers cannot be priced. Check the amounts.' : out
}

/** What the money protects: blank is none, anything else must be a plain amount. */
export function readProtects(raw: string): number | string {
  const cleaned = raw.replace(/[^0-9.]/g, '')
  if (cleaned === '' || cleaned === '.') return 0
  const n = Number(cleaned)
  return finite(n) && n <= 1e10 ? n : 'Enter what this protects as zero or more.'
}

/** The must-pay run: the same cost, with no revenue or margin asked for and none shown. */
export function runCostOnly(
  slug: RoiSlug,
  fields: readonly RoiField[],
  raw: Record<string, string>,
  protectsRaw = '',
  scenario?: RoiScenario,
): CostOnlyOutcome | string {
  const protects = readProtects(protectsRaw)
  if (typeof protects === 'string') return protects
  const values = applyRoiScenario(readValues(fields, raw), scenario)
  const out = MODELS[slug]({ ...values.numbers, protects }, values.selects, 'cost-only')
  return typeof out !== 'string' && !('mode' in out) ? 'These numbers cannot be priced. Check the amounts.' : out
}

const signed = (n: number) => (n < 0 ? `-${formatMoney(-n)}` : formatMoney(n))

/** "<Name> (cost only): $80,000 for 3 months, protects $120,000; cost $X". */
export function costOnlySummary(name: string, facts: string, cost: string): string {
  return buildSummary(`${name} (cost only)`, facts, [`cost ${cost}`])
}

/** The one-line summary that travels with the lead: "<Name>: <inputs>; cost $X; net gain $Y", or the cost-only form. */
export function roiSummary(name: string, o: RoiOutcome | CostOnlyOutcome): string {
  if ('mode' in o) return costOnlySummary(name, o.facts, formatMoney(o.cost))
  const base = `${name}: ${o.facts}; cost ${formatMoney(o.cost)}; net gain ${signed(o.netGain)}`
  const full = `${base}; ${SUMMARY_ASSUMPTION}`
  return full.length <= SUMMARY_MAX ? full : base
}
