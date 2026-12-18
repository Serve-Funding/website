/**
 * The ONE source of typical ranges for the calculator inputs: the caption under each field, the
 * band a value is compared against, and the plain-English note shown when it falls outside.
 * Rules of thumb for learning, not quotes. A note never blocks a result.
 * A caption shows a range only where our own offers support one. Where only meetings say it, one number; where nothing does, none.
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
    caption: 'Typical: 1.20 to 1.50',
    min: 1.2,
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
} satisfies Record<string, FieldRange>

export type RangeKey = keyof typeof RANGES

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

/** The one fee field: a percent of the funded amount, taken out of the cash you receive. */
export const FEE_FIELD = {
  label: 'Fees in your quote (optional)',
  caption: 'Broker or origination fees count. Check your quote.',
} as const
