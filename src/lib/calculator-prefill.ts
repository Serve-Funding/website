/**
 * Query-param pre-fill for the factor rate calculator. A PUBLISHED CONTRACT: funding stories link to it,
 * so never rename a parameter. Values are INITIAL only, parsed here once, clamped to the bounds the fields use.
 *
 * Params (percents are typed as 12, not 0.12; all numbers plain digits with an optional decimal part):
 *   amount, factor, months, freq (daily|weekly|monthly), fee (percent), revenue
 *   from=funding shows a neutral "example numbers from a funding story" note
 *
 * Rules: unknown params are ignored; a value that is not a plain non-negative number is ignored; a number is
 * clamped into the field's bounds (zero is ignored where the field cannot be zero); enumerations map known
 * values only, case-sensitively, and anything else is dropped. The URL is untrusted input.
 */

import { FIELD_LIMITS as L, type Frequency } from '@/lib/finance-math'

export interface PrefillValues {
  funding?: string
  factor?: string
  termMonths?: string
  freq?: Frequency
  feePct?: string
  revenue?: string
}

export interface CalculatorPrefill {
  fromFunding: boolean
  values: PrefillValues
}

interface NumberSpec {
  param: string
  field: Exclude<keyof PrefillValues, 'freq'>
  min: number
  max: number
  allowZero?: boolean
}

const AMOUNT = { min: 1, max: L.maxAmount }
const MONTHS = { min: L.minTermMonths, max: L.maxTermMonths }

const NUMBERS: NumberSpec[] = [
  { param: 'amount', field: 'funding', ...AMOUNT },
  { param: 'factor', field: 'factor', min: L.minFactor, max: L.maxFactor },
  { param: 'months', field: 'termMonths', ...MONTHS },
  { param: 'fee', field: 'feePct', min: 0, max: L.maxFeePct, allowZero: true },
  { param: 'revenue', field: 'revenue', ...AMOUNT },
]

const FREQUENCIES: readonly Frequency[] = ['daily', 'weekly', 'monthly']
const PLAIN_NUMBER = /^\d{1,15}(?:\.\d{1,6})?$/

type ParamSource = { get(name: string): string | null }

function readNumber(raw: string | null, spec: Pick<NumberSpec, 'min' | 'max' | 'allowZero'>): string | undefined {
  if (raw === null || !PLAIN_NUMBER.test(raw)) return undefined
  const n = Number(raw)
  if (!Number.isFinite(n) || n < 0 || (n === 0 && !spec.allowZero)) return undefined
  return String(Number(Math.min(spec.max, Math.max(spec.min, n)).toFixed(4)))
}

export function parsePrefill(_slug: string, params: ParamSource): CalculatorPrefill {
  const values: PrefillValues = {}
  for (const spec of NUMBERS) {
    const v = readNumber(params.get(spec.param), spec)
    if (v !== undefined) values[spec.field] = v
  }
  const freq = FREQUENCIES.find(f => f === params.get('freq'))
  if (freq) values.freq = freq
  return { fromFunding: params.get('from') === 'funding', values }
}

export const FUNDING_NOTE =
  "Starting from example numbers based on the funding story you were reading. They are illustrative, not that client's terms. Change anything."
