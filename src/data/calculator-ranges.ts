/**
 * The ONE source of typical ranges for the calculator inputs: the caption under each field, the
 * band a value is compared against, and the plain-English note shown when it falls outside.
 * Rules of thumb for learning, not quotes. A note never blocks a result.
 */

export interface RangeNote {
  message: string
  href?: string
  linkText?: string
}

export interface FieldRange {
  caption: string
  /** The typical band, shown in the caption. Absent when the site makes no numeric claim. */
  min?: number
  max?: number
  /** Notes fire below `warnBelow` / above `warnAbove`. Default to min / max; omit a side to never note it. */
  warnBelow?: number
  warnAbove?: number
  low?: RangeNote
  high?: RangeNote
}

export const RANGES = {
  factor: {
    caption: 'Typical: 1.15 to 1.50',
    min: 1.15,
    max: 1.5,
    warnBelow: 1.1,
    warnAbove: 1.6,
    low: { message: 'A factor below 1.10 is unusual. Check it is not a monthly or longer-term figure.' },
    high: { message: 'A factor above 1.60 is unusual. Check the figure and the yearly rate.' },
  },
  factorTerm: {
    caption: 'Typical: 3 to 18 months',
    min: 3,
    max: 18,
    warnBelow: 2,
    warnAbove: 24,
    low: { message: 'Under 2 months is very short. Check you entered months, not weeks.' },
    high: { message: 'Over 24 months is rare for a factor-rate product. Check months, not days.' },
  },
  fee: {
    caption: 'Typical: 0%–6%',
    min: 0,
    max: 6,
    warnAbove: 10,
    high: { message: 'A fee above 10% is unusual. Check it is a percent, not dollars.' },
  },
  loanApr: {
    caption: 'Typical: 6%–30% a year',
    min: 6,
    max: 30,
    warnBelow: 6,
    warnAbove: 60,
    low: { message: 'A rate under 6% is rare for a small-business loan. Check it is yearly, not monthly.' },
    high: {
      message: 'Above 60% is unusual for a term loan. Factor-rate products run this high.',
      href: '/calculators/factor-rate-to-apr',
      linkText: 'Try the factor rate calculator',
    },
  },
  loanTerm: {
    caption: 'Typical: 12 to 120 months',
    min: 12,
    max: 120,
    warnAbove: 120,
    high: { message: 'Terms this long are usually real estate. Check months, not days.' },
  },
  advanceRate: {
    caption: 'Typical: 75%–95%',
    min: 75,
    max: 95,
    low: { message: 'Under 75% is lower than usual. Check it is the share you get up front.' },
    high: { message: 'Above 95% is unusual, since the factor holds a reserve. Check the figure.' },
  },
  daysToPay: {
    caption: 'Typical: 15 to 90 days',
    min: 15,
    max: 90,
    low: { message: 'Under 15 days is quick for a business customer. Check days, not weeks.' },
    high: { message: 'Over 90 days is unusually long. Check days, not months.' },
  },
  payoffTerm: {
    caption: 'Typical: 1 to 24 months',
    min: 1,
    max: 24,
    warnAbove: 36,
    high: { message: 'Over 36 months is long for money meant to pay for itself. Check months, not days.' },
  },
  payoffMargin: {
    caption: 'Typical: 5%–40%',
    min: 5,
    max: 40,
    warnBelow: 2,
    warnAbove: 60,
    low: { message: 'A margin under 2% leaves little to repay with. Check it is a percent, not dollars.' },
    high: { message: 'A margin above 60% is unusual. Check it is a percent of revenue.' },
  },
  payoffRevenue: {
    caption: 'Only the extra revenue, not your whole business.',
  },
  factoringFee: {
    caption: 'Per 30 days or per invoice. Check which.',
  },
} satisfies Record<string, FieldRange>

export type RangeKey = keyof typeof RANGES

export const REVENUE_SHARE_WARNING = 0.25

const asRange = (key: RangeKey): FieldRange => RANGES[key]

/** True when `value` sits inside the typical band (a field with no numeric band always passes). */
export function inTypicalBand(key: RangeKey, value: number): boolean {
  const { min, max } = asRange(key)
  if (!Number.isFinite(value)) return false
  return (min === undefined || value >= min) && (max === undefined || value <= max)
}

/** The calm note for an unusual value, or null. Blank, non-numeric and non-positive input gets none. */
export function rangeNote(key: RangeKey, value: number): RangeNote | null {
  if (!Number.isFinite(value) || value <= 0) return null
  const r = asRange(key)
  const below = r.warnBelow ?? (r.low ? r.min : undefined)
  const above = r.warnAbove ?? (r.high ? r.max : undefined)
  if (below !== undefined && r.low && value < below) return r.low
  if (above !== undefined && r.high && value > above) return r.high
  return null
}
