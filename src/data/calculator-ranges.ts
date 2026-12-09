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
    caption: 'Typical: 80%–90%',
    min: 80,
    max: 90,
    warnBelow: 65,
    warnAbove: 92,
    low: { message: 'Under 65% is lower than usual. Check it is the share you get up front.' },
    high: { message: 'Few factors advance more than 92%. Check the figure.' },
  },
  daysToPay: {
    caption: 'Typical: 30 to 90 days',
    min: 30,
    max: 90,
    low: { message: 'Under 30 days is quick for a business customer. Check days, not weeks.' },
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
    caption: 'Percent of the invoice per 30 days. Check your quote.',
    min: 1,
    max: 3,
    warnBelow: 0.5,
    warnAbove: 5,
    low: { message: 'Under 0.5% per 30 days is rare. Check whether your quote is per invoice.' },
    high: { message: 'Above 5% per 30 days is unusual. Check the figure is per 30 days.' },
  },
  mcaTerm: {
    caption: 'Typical: 3 to 12 months',
    min: 3,
    max: 12,
    warnBelow: 2,
    warnAbove: 18,
    low: { message: 'Under 2 months is very short. Check you entered months, not weeks.' },
    high: { message: 'Over 18 months is long for a cash advance. Check months, not days.' },
  },
  rbfTerm: {
    caption: 'Typical: 10 to 24 months',
    min: 10,
    max: 24,
    warnBelow: 6,
    warnAbove: 36,
    low: { message: 'Under 6 months is very short for this product. Check months, not weeks.' },
    high: { message: 'Over 36 months is long for revenue-based financing. Check months, not days.' },
  },
  poFee: {
    caption: 'Typical: 2%–3% per 30 days',
    min: 2,
    max: 3,
    warnBelow: 1,
    warnAbove: 5,
    low: { message: 'Under 1% per 30 days is unusually low. Check it is not a yearly figure.' },
    high: { message: 'Above 5% per 30 days is unusual. Check it is per 30 days, not per order.' },
  },
  poDays: {
    caption: 'From funding the supplier to being paid.',
  },
  ablApr: {
    caption: 'Typical: 8%–18% a year',
    min: 8,
    max: 18,
    warnBelow: 4,
    warnAbove: 30,
    low: { message: 'Under 4% is rare for an asset-based line. Check it is yearly, not monthly.' },
    high: { message: 'Above 30% is unusual for an asset-based line. Check it is yearly.' },
  },
  equipApr: {
    caption: 'Typical: 7%–20% a year',
    min: 7,
    max: 20,
    warnBelow: 3,
    warnAbove: 35,
    low: { message: 'Under 3% is rare outside manufacturer promotions. Check it is yearly.' },
    high: { message: 'Above 35% is unusual for equipment. Check it is yearly, not a factor rate.' },
  },
  equipTerm: {
    caption: 'Typical: 36 to 84 months',
    min: 36,
    max: 84,
    warnBelow: 6,
    warnAbove: 96,
    low: { message: 'Under 6 months is very short for equipment. Check months, not weeks.' },
    high: { message: 'Over 96 months is rare. Check months, not days.' },
  },
  bridgeApr: {
    caption: 'Typical: 10%–18% a year',
    min: 10,
    max: 18,
    warnBelow: 6,
    warnAbove: 30,
    low: { message: 'Under 6% is rare for a bridge. Check it is yearly, not monthly.' },
    high: { message: 'Above 30% is unusual for a bridge. Check it is yearly.' },
  },
  bridgePoints: {
    caption: 'Typical: 1 to 4 points',
    min: 1,
    max: 4,
    warnAbove: 5,
    high: { message: 'More than 5 points is unusual. A point is 1% of the amount, paid up front.' },
  },
  bridgeTerm: {
    caption: 'Typical: 3 to 18 months',
    min: 3,
    max: 18,
    warnBelow: 2,
    warnAbove: 24,
    low: { message: 'Under 2 months is very short. Check months, not weeks.' },
    high: { message: 'Over 24 months is long for a bridge. Check months, not days.' },
  },
  sbaApr: {
    caption: 'Typical: 8%–14% a year',
    min: 8,
    max: 14,
    warnBelow: 5,
    warnAbove: 20,
    low: { message: 'Under 5% is rare for an SBA loan. Check it is yearly.' },
    high: { message: 'Above 20% is unusual for an SBA loan. Check it is yearly.' },
  },
  sbaWait: {
    caption: 'Versus faster money. Blank for none.',
  },
  locApr: {
    caption: 'Typical: 10%–35% a year',
    min: 10,
    max: 35,
    warnBelow: 5,
    warnAbove: 60,
    low: { message: 'Under 5% is rare for a business line of credit. Check it is yearly.' },
    high: { message: 'Above 60% is unusual for a line of credit. Check it is yearly.' },
  },
  locMonths: {
    caption: 'Average months the balance is drawn.',
  },
  invApr: {
    caption: 'Typical: 12%–30% a year',
    min: 12,
    max: 30,
    warnBelow: 6,
    warnAbove: 50,
    low: { message: 'Under 6% is rare for inventory financing. Check it is yearly.' },
    high: { message: 'Above 50% is unusual for inventory financing. Check it is yearly.' },
  },
  invDays: {
    caption: 'Days from buying it to selling it.',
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

/** The one fee field on every tool that prices an offer: a percent of the funded amount, taken out of the cash you receive. */
export const FEE_FIELD = {
  label: 'Fees in your quote (optional)',
  caption: 'Broker or origination fees count. Check your quote.',
} as const

/** The one line under the factoring answer: built from the bands above so the page and the fields cannot disagree. */
export const FACTORING_TYPICAL = `Typical: ${RANGES.advanceRate.min}%–${RANGES.advanceRate.max}% advance, ${RANGES.factoringFee.min}%–${RANGES.factoringFee.max}% per 30 days, paid in ${RANGES.daysToPay.min}–${RANGES.daysToPay.max} days.`
