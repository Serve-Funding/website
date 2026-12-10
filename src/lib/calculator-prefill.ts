/**
 * Query-param pre-fill for the /calculators tools. A PUBLISHED CONTRACT: other builders generate links to it,
 * so never rename a parameter. Values are INITIAL only, parsed here once, clamped to the bounds the fields use.
 *
 * Params per tool (percents are typed as 12, not 0.12; all numbers plain digits with an optional decimal part):
 *   factor-rate-to-apr            amount, factor, months, freq (daily|weekly|monthly), fee (percent), revenue
 *   total-cost-of-a-loan          amount, apr (percent), months, fee (percent)
 *   invoice-factoring-cost        invoice, advance (percent), fee (percent per 30 days), days
 *   alternative-funding-roi-calculator  amount, months, revenue, margin (percent), protects (dollars),
 *                                  situation (big-order|inventory|equipment|slow-payers|growth|acquisition|
 *                                  payroll-gap|tax-bill; the last two are cost-only: no revenue or margin)
 *   compare-offers                revenue only
 *   <product>-roi-calculator      situation (that product's example), plus the product's own params, listed per
 *                                 field in src/data/roi-calculators.ts: amount, months, revenue, margin, factor, fee,
 *                                 freq (weekly|monthly), advance, days, apr, down, supplier, other, points, wait,
 *                                 and, on pages that have cost-only examples, protects (dollars).
 *                                 Equipment revenue is per month; SBA revenue is per year.
 *   any tool                      from=funding shows a neutral "example numbers from a funding story" note
 *
 * Rules: unknown params are ignored; a value that is not a plain non-negative number is ignored; a number is
 * clamped into the field's bounds (zero is ignored where the field cannot be zero); enumerations map known
 * values only, case-sensitively, and anything else is dropped. The URL is untrusted input.
 * `situation` loads that example first, then any numeric param overrides it.
 */

import { FIELD_LIMITS as L, type Frequency } from '@/lib/finance-math'
import { PAYOFF_SITUATIONS, PAYOFF_SITUATION_IDS, type PayoffSituationId } from '@/lib/calculator-defaults'
import { getRoiCalculator } from '@/data/roi-calculators'

export interface PrefillValues {
  funding?: string
  factor?: string
  termMonths?: string
  freq?: Frequency
  feePct?: string
  revenue?: string
  apr?: string
  invoice?: string
  advancePct?: string
  feePctPer30?: string
  daysOpen?: string
  margin?: string
  /** Cost-only runs: dollars the money protects. */
  protects?: string
  situation?: string
  /** Per-product ROI calculators: field id to the value typed into it. */
  roi?: Record<string, string>
}

export interface CalculatorPrefill {
  fromFunding: boolean
  values: PrefillValues
}

type NumericField = Exclude<keyof PrefillValues, 'freq' | 'situation' | 'roi'>

interface NumberSpec {
  param: string
  field: NumericField
  min: number
  max: number
  allowZero?: boolean
}

const AMOUNT = { min: 1, max: L.maxAmount }
const MONTHS = { min: L.minTermMonths, max: L.maxTermMonths }

const NUMBERS: Record<string, NumberSpec[]> = {
  'bank-loan-vs-merchant-cash-advance-calculator': [{ param: 'amount', field: 'funding', ...AMOUNT }],
  'factor-rate-to-apr': [
    { param: 'amount', field: 'funding', ...AMOUNT },
    { param: 'factor', field: 'factor', min: L.minFactor, max: L.maxFactor },
    { param: 'months', field: 'termMonths', ...MONTHS },
    { param: 'fee', field: 'feePct', min: 0, max: L.maxFeePct, allowZero: true },
    { param: 'revenue', field: 'revenue', ...AMOUNT },
  ],
  'total-cost-of-a-loan': [
    { param: 'amount', field: 'funding', ...AMOUNT },
    { param: 'apr', field: 'apr', min: 0, max: L.maxAprPct, allowZero: true },
    { param: 'months', field: 'termMonths', ...MONTHS },
    { param: 'fee', field: 'feePct', min: 0, max: L.maxFeePct, allowZero: true },
  ],
  'invoice-factoring-cost': [
    { param: 'invoice', field: 'invoice', ...AMOUNT },
    { param: 'advance', field: 'advancePct', min: L.minAdvancePct, max: L.maxAdvancePct },
    { param: 'fee', field: 'feePctPer30', min: 0, max: L.maxFactoringFeePct, allowZero: true },
    { param: 'days', field: 'daysOpen', min: 1, max: L.maxDays },
  ],
  'alternative-funding-roi-calculator': [
    { param: 'amount', field: 'funding', ...AMOUNT },
    { param: 'months', field: 'termMonths', ...MONTHS },
    { param: 'revenue', field: 'revenue', ...AMOUNT },
    { param: 'margin', field: 'margin', min: 0, max: L.maxMarginPct, allowZero: true },
    { param: 'protects', field: 'protects', ...AMOUNT },
  ],
  'compare-offers': [{ param: 'revenue', field: 'revenue', ...AMOUNT }],
}

const FREQUENCIES: readonly Frequency[] = ['daily', 'weekly', 'monthly']
const PLAIN_NUMBER = /^\d{1,15}(?:\.\d{1,6})?$/

type ParamSource = { get(name: string): string | null }

function readNumber(raw: string | null, spec: Pick<NumberSpec, 'min' | 'max' | 'allowZero'>): string | undefined {
  if (raw === null || !PLAIN_NUMBER.test(raw)) return undefined
  const n = Number(raw)
  if (!Number.isFinite(n) || n < 0 || (n === 0 && !spec.allowZero)) return undefined
  return String(Number(Math.min(spec.max, Math.max(spec.min, n)).toFixed(4)))
}

export function parsePrefill(slug: string, params: ParamSource): CalculatorPrefill {
  const values: PrefillValues = {}
  const fromFunding = params.get('from') === 'funding'

  if (slug === 'alternative-funding-roi-calculator') {
    const id = params.get('situation')
    const situation = PAYOFF_SITUATION_IDS.find(s => s === id)
    const example = PAYOFF_SITUATIONS.find(s => s.id === situation)
    if (situation && example) {
      values.situation = situation
      values.funding = example.amount
      values.termMonths = example.termMonths
      if (example.revenue) values.revenue = example.revenue
      if (example.margin) values.margin = example.margin
      if (example.protects) values.protects = example.protects
    }
  }

  const roi = getRoiCalculator(slug)
  if (roi) {
    const roiValues: Record<string, string> = {}
    const id = params.get('situation')
    const example = roi.situations.find(s => s.id === id)
    if (example) {
      values.situation = example.id
      Object.assign(roiValues, example.values)
    }
    for (const f of roi.fields) {
      const raw = params.get(f.param)
      if (f.kind === 'select') {
        const option = f.options.find(o => o.value === raw)
        if (option) roiValues[f.id] = option.value
        continue
      }
      const v = readNumber(raw, { min: f.min, max: f.max, allowZero: f.optional || f.min === 0 })
      if (v !== undefined) roiValues[f.id] = v
    }
    if (Object.keys(roiValues).length > 0) values.roi = roiValues
    if (roi.situations.some(s => s.mode === 'cost-only')) {
      const protects = readNumber(params.get('protects'), AMOUNT)
      if (protects !== undefined) values.protects = protects
      else if (example?.protects) values.protects = example.protects
    }
  }

  for (const spec of NUMBERS[slug] ?? []) {
    const v = readNumber(params.get(spec.param), spec)
    if (v !== undefined) values[spec.field] = v
  }

  if (slug === 'factor-rate-to-apr') {
    const freq = FREQUENCIES.find(f => f === params.get('freq'))
    if (freq) values.freq = freq
  }

  return { fromFunding, values }
}

export const FUNDING_NOTE =
  "Starting from example numbers based on the funding story you were reading. They are illustrative, not that client's terms. Change anything."
