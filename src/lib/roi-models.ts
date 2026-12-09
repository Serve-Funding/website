/**
 * Cost models for the per-product ROI calculators. Pure and dependency-free (finance-math only).
 * Every model answers the same question, "will the profit this money earns beat what it costs?",
 * and returns a plain-language problem string for input it cannot price, never NaN.
 */

import type { RangeKey } from '@/data/calculator-ranges'
import {
  checkOffer,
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

export interface RoiSituation {
  id: string
  label: string
  /** One line, 14 words or fewer. */
  description: string
  values: Record<string, string>
}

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

export type RoiModel = (n: Record<string, number>, s: Record<string, string>) => RoiOutcome | string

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

function factorModel(freqOf: (s: Record<string, string>) => 'daily' | 'weekly' | 'monthly', noun: string): RoiModel {
  return (n, s) => {
    const problem = checkAmount(n, 'the amount you receive') ?? checkEarnings(n)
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
    const profit = (n.revenue * n.margin) / 100
    const details: RoiDetail[] = [
      { label: 'You receive', value: formatMoney(priced.net) },
      { label: 'You repay', value: formatMoney(priced.payback) },
      { label: `${freq[0].toUpperCase()}${freq.slice(1)} payment`, value: formatMoneyCents(priced.payment) },
      { label: 'Estimated APR', value: formatApr(priced.apr) },
    ]
    return outcome({
      profit,
      cost: priced.cost,
      verdictCost: priced.cost,
      breakEven: breakEvenLine(priced.cost, n.revenue, n.margin),
      details,
      facts: `${formatMoney(n.amount)} ${noun}, ${plain(n.factor)} factor over ${plain(n.months)} months, expects ${formatMoney(n.revenue)} revenue at ${plain(n.margin)}% margin`,
    })
  }
}

const revolvingModel = (extraFee: boolean): RoiModel => (n) => {
  const problem = checkAmount(n, 'the amount you draw') ?? checkRate(n, 300) ?? checkMonths(n, 'the months drawn') ?? checkEarnings(n)
  if (problem) return problem
  const interest = revolvingCost(n.amount, n.apr / 100, n.months)
  if (interest === null) return 'These numbers cannot be priced. Check the rate and the months.'
  const fee = extraFee ? (n.amount * (n.fee || 0)) / 100 : 0
  if (extraFee && (n.fee < 0 || n.fee > 30)) return 'Enter a fee between 0% and 30%.'
  const cost = interest + fee
  const profit = (n.revenue * n.margin) / 100
  const details: RoiDetail[] = [{ label: 'Interest', value: formatMoney(interest) }]
  if (extraFee && fee > 0) details.push({ label: 'Fees', value: formatMoney(fee) })
  details.push({ label: 'Cost per month', value: formatMoney(cost / n.months) })
  return outcome({
    profit,
    cost,
    verdictCost: cost,
    breakEven: breakEvenLine(cost, n.revenue, n.margin),
    details,
    facts: `${formatMoney(n.amount)} drawn at ${plain(n.apr)}% for ${plain(n.months)} months, expects ${formatMoney(n.revenue)} revenue at ${plain(n.margin)}% margin`,
  })
}

const MCA: RoiModel = factorModel(() => 'daily', 'advance')

const RBF: RoiModel = factorModel(s => (s.freq === 'monthly' ? 'monthly' : 'weekly'), 'of financing')

const FACTORING: RoiModel = n => {
  const problem = checkAmount(n, 'the invoice amount') ?? checkEarnings(n)
  if (problem) return problem
  const priced = priceFactoring({ invoice: n.amount, advancePct: n.advance / 100, feePctPer30: n.fee / 100, daysOpen: n.days })
  if (!priced) {
    if (!(n.advance > 0 && n.advance <= 100)) return 'Enter an advance between 1% and 100%.'
    if (!(n.fee >= 0 && n.fee <= 20)) return 'Enter a fee between 0% and 20% per 30 days.'
    if (!(n.days >= 1 && n.days <= 365)) return 'Enter between 1 and 365 days until your customer pays.'
    return 'At these numbers the fee would use up the whole reserve. Check the fee and the days.'
  }
  const profit = (n.revenue * n.margin) / 100
  return outcome({
    profit,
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
  })
}

const ABL: RoiModel = revolvingModel(false)

const LINE_OF_CREDIT: RoiModel = revolvingModel(true)

const EQUIPMENT: RoiModel = n => {
  const problem = checkAmount(n, 'the equipment price') ?? checkRate(n, 100) ?? checkMonths(n, 'a term')
  if (problem) return problem
  if (!finite(n.revenue) || n.revenue <= 0) return 'Enter the extra revenue per month, greater than zero.'
  if (!finite(n.margin) || n.margin < 0 || n.margin > 100) return 'Enter a margin between 0% and 100%.'
  const down = n.down || 0
  if (down < 0 || down >= n.amount) return 'Enter a down payment below the equipment price.'
  const priced = priceOffer({ funding: n.amount - down, apr: n.apr / 100, termMonths: n.months, freq: 'monthly' })
  if (!priced) return 'These numbers cannot be priced. Check the rate and the term.'
  const interest = priced.cost
  const outlay = n.amount + interest
  const monthlyProfit = (n.revenue * n.margin) / 100
  const profit = monthlyProfit * n.months
  const payback = paybackMonths(outlay, monthlyProfit)
  return outcome({
    profit,
    cost: interest,
    verdictCost: outlay,
    netGain: profit - outlay,
    breakEven: `Break-even margin: ${formatPct(outlay / (n.revenue * n.months), 1)}. Your plan assumes ${plain(n.margin)}%.`,
    details: [
      { label: 'Monthly payment', value: formatMoneyCents(priced.payment) },
      { label: 'Interest', value: formatMoney(interest) },
      { label: 'Price plus interest', value: formatMoney(outlay) },
    ],
    extra:
      payback === null
        ? { label: 'Payback period', value: 'None', sub: 'No profit to repay it with.' }
        : {
            label: 'Payback period',
            value: `${Math.max(1, Math.round(payback))} months`,
            sub: payback > n.months ? 'Longer than the loan term.' : 'Within the loan term.',
          },
    facts: `${formatMoney(n.amount)} equipment${down > 0 ? ` with ${formatMoney(down)} down` : ''} at ${plain(n.apr)}% over ${plain(n.months)} months, adds ${formatMoney(n.revenue)} a month at ${plain(n.margin)}% margin`,
  })
}

const PURCHASE_ORDER: RoiModel = n => {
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
  if (priced.profit <= 0) return 'The order earns nothing after the supplier and your other costs. Check those figures.'
  return outcome({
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
  })
}

const BRIDGE: RoiModel = n => {
  const problem = checkAmount(n, 'the bridge amount') ?? checkRate(n, 300) ?? checkMonths(n, 'the months to the takeout') ?? checkEarnings(n)
  if (problem) return problem
  const points = n.points || 0
  if (points < 0 || points > 10) return 'Enter points between 0 and 10.'
  const interest = revolvingCost(n.amount, n.apr / 100, n.months)
  if (interest === null) return 'These numbers cannot be priced. Check the rate and the months.'
  const pointsCost = (n.amount * points) / 100
  const cost = interest + pointsCost
  return outcome({
    profit: (n.revenue * n.margin) / 100,
    cost,
    verdictCost: cost,
    breakEven: breakEvenLine(cost, n.revenue, n.margin),
    details: [
      { label: 'Interest', value: formatMoney(interest) },
      { label: 'Points', value: formatMoney(pointsCost) },
      { label: 'Cost per month', value: formatMoney(cost / n.months) },
    ],
    facts: `${formatMoney(n.amount)} bridge at ${plain(n.apr)}%${points > 0 ? ` and ${plain(points)} points` : ''} for ${plain(n.months)} months, the deal brings in ${formatMoney(n.revenue)} at ${plain(n.margin)}% margin`,
  })
}

const SBA_MONTHS = 120
const SBA_WEEKS = 520

const SBA: RoiModel = n => {
  const problem = checkAmount(n, 'the loan amount') ?? checkRate(n, 100) ?? checkEarnings(n, true)
  if (problem) return problem
  const wait = n.wait || 0
  if (wait < 0 || wait > 104) return 'Enter the extra weeks between 0 and 104.'
  const priced = priceOffer({ funding: n.amount, apr: n.apr / 100, feePct: (n.fee || 0) / 100, termMonths: SBA_MONTHS, freq: 'monthly' })
  if (!priced) return 'These numbers cannot be priced. Check the rate and the fee.'
  const profit = ((n.revenue * n.margin) / 100) * (SBA_MONTHS / 12)
  const waiting = costOfWaiting(profit, SBA_WEEKS, wait)
  if (waiting === null) return 'These numbers cannot be priced. Check the revenue and the weeks.'
  const cost = priced.cost
  return outcome({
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
  })
}

const INVENTORY: RoiModel = n => {
  const problem = checkAmount(n, 'the inventory purchase') ?? checkRate(n, 300) ?? checkEarnings(n)
  if (problem) return problem
  if (!finite(n.days) || n.days < 1 || n.days > 365) return 'Enter between 1 and 365 days to sell through.'
  const cost = revolvingCost(n.amount, n.apr / 100, (n.days / 365) * 12)
  if (cost === null) return 'These numbers cannot be priced. Check the rate and the days.'
  return outcome({
    profit: (n.revenue * n.margin) / 100,
    cost,
    verdictCost: cost,
    breakEven: breakEvenLine(cost, n.revenue, n.margin),
    details: [
      { label: 'Interest while it sits', value: formatMoney(cost) },
      { label: 'Cost per day', value: formatMoneyCents(cost / n.days) },
    ],
    facts: `${formatMoney(n.amount)} of inventory at ${plain(n.apr)}% for ${plain(n.days)} days to sell, sells for ${formatMoney(n.revenue)} at ${plain(n.margin)}% margin`,
  })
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
  return MODELS[slug](values.numbers, values.selects)
}

const signed = (n: number) => (n < 0 ? `-${formatMoney(-n)}` : formatMoney(n))

/** The one-line summary that travels with the lead: "<Name>: <inputs>; cost $X; net gain $Y". */
export function roiSummary(name: string, o: RoiOutcome): string {
  return `${name}: ${o.facts}; cost ${formatMoney(o.cost)}; net gain ${signed(o.netGain)}`
}
