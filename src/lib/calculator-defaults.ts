import type { Frequency } from '@/lib/finance-math'

/** Starting values for each tool. The worked examples on the pages are computed from these. */
export const FACTOR_DEFAULTS = {
  funding: '100000',
  factor: '1.30',
  termMonths: '6',
  freq: 'daily' as Frequency,
  feePct: '',
  revenue: '120000',
}

export const LOAN_DEFAULTS = {
  funding: '100000',
  apr: '9',
  termMonths: '48',
  feePct: '',
}

export const FACTORING_DEFAULTS = {
  invoice: '40000',
  advancePct: '85',
  feePctPer30: '1.5',
  daysOpen: '60',
}

export interface CompareOfferDefaults {
  pricing: 'factor' | 'apr'
  rate: string
  funding: string
  termMonths: string
  freq: Frequency
  feePct: string
}

export const COMPARE_DEFAULTS: { revenue: string; offers: CompareOfferDefaults[] } = {
  revenue: '120000',
  offers: [
    { pricing: 'factor', rate: '1.30', funding: '100000', termMonths: '6', freq: 'daily', feePct: '' },
    { pricing: 'apr', rate: '24', funding: '100000', termMonths: '12', freq: 'monthly', feePct: '2' },
    { pricing: 'factor', rate: '1.25', funding: '100000', termMonths: '9', freq: 'weekly', feePct: '' },
  ],
}

/** "Start from an example" presets. Labels say Example, never typical or quote. */
export interface FactorExample {
  label: string
  funding: string
  factor: string
  termMonths: string
  freq: Frequency
  feePct: string
  revenue: string
}

export const FACTOR_EXAMPLES: FactorExample[] = [
  { label: 'Example: revenue-based loan', funding: '100000', factor: '1.25', termMonths: '9', freq: 'weekly', feePct: '', revenue: '120000' },
  { label: 'Example: cash advance', funding: '100000', factor: '1.35', termMonths: '6', freq: 'daily', feePct: '', revenue: '120000' },
  { label: 'Example: short and expensive', funding: '100000', factor: '1.45', termMonths: '4', freq: 'daily', feePct: '', revenue: '120000' },
]

export interface LoanExample {
  label: string
  funding: string
  apr: string
  termMonths: string
  feePct: string
}

export const LOAN_EXAMPLES: LoanExample[] = [
  { label: 'Example: bank term loan', funding: '100000', apr: '11', termMonths: '60', feePct: '' },
  { label: 'Example: equipment loan', funding: '100000', apr: '9.8', termMonths: '60', feePct: '' },
  { label: 'Example: revenue-based loan', funding: '100000', apr: '45', termMonths: '12', feePct: '' },
]

export interface FactoringExample {
  label: string
  invoice: string
  advancePct: string
  feePctPer30: string
  daysOpen: string
}

export const FACTORING_EXAMPLES: FactoringExample[] = [30, 60, 90].map(days => ({
  label: `Example: customer pays in ${days} days`,
  invoice: '40000',
  advancePct: '85',
  feePctPer30: '1.5',
  daysOpen: String(days),
}))

export const COMPARE_EXAMPLE: { revenue: string; offers: CompareOfferDefaults[] } = {
  revenue: '120000',
  offers: [
    { pricing: 'apr', rate: '11', funding: '100000', termMonths: '60', freq: 'monthly', feePct: '' },
    { pricing: 'factor', rate: '1.25', funding: '100000', termMonths: '9', freq: 'weekly', feePct: '' },
    { pricing: 'factor', rate: '1.35', funding: '100000', termMonths: '6', freq: 'daily', feePct: '' },
  ],
}

export const PAYOFF_SITUATION_IDS = ['big-order', 'inventory', 'equipment', 'slow-payers', 'growth', 'acquisition', 'payroll-gap', 'tax-bill'] as const
export type PayoffSituationId = (typeof PAYOFF_SITUATION_IDS)[number]

export interface PayoffSituation {
  id: PayoffSituationId
  label: string
  /** One line, 14 words or fewer. */
  description: string
  /** 'cost-only' is a must-pay need: only the cost of the money is shown, so revenue and margin are blank. */
  mode: 'return' | 'cost-only'
  amount: string
  termMonths: string
  revenue: string
  /** Percent. */
  margin: string
  /** Cost-only: what the money protects, in dollars. Blank for none. */
  protects: string
}

/** Situation chips. Each loads an editable example, never a quote. */
export const PAYOFF_SITUATIONS: readonly PayoffSituation[] = [
  {
    id: 'big-order',
    label: 'A big order',
    description:
      'A manufacturer buys materials to build a large customer order before payment.',
    mode: 'return',
    amount: '100000',
    termMonths: '6',
    revenue: '250000',
    margin: '20',
    protects: '',
  },
  {
    id: 'inventory',
    label: 'Seasonal inventory',
    description: 'A retailer buys inventory ahead of its busy season and sells through it.',
    mode: 'return',
    amount: '60000',
    termMonths: '6',
    revenue: '150000',
    margin: '35',
    protects: '',
  },
  {
    id: 'equipment',
    label: 'Equipment',
    description: 'A business buys a machine that lets it take on more work.',
    mode: 'return',
    amount: '120000',
    termMonths: '24',
    revenue: '200000',
    margin: '30',
    protects: '',
  },
  {
    id: 'slow-payers',
    label: 'Slow payers',
    description:
      'A contractor covers payroll and materials while waiting 60 to 90 days for payment.',
    mode: 'return',
    amount: '80000',
    termMonths: '3',
    revenue: '120000',
    margin: '15',
    protects: '',
  },
  {
    id: 'growth',
    label: 'Growth push',
    description: 'A business hires a sales team and expects new revenue over a year.',
    mode: 'return',
    amount: '75000',
    termMonths: '12',
    revenue: '150000',
    margin: '20',
    protects: '',
  },
  {
    id: 'acquisition',
    label: 'Acquisition',
    description: 'An owner buys a competitor or second location and counts its revenue.',
    mode: 'return',
    amount: '250000',
    termMonths: '24',
    revenue: '600000',
    margin: '15',
    protects: '',
  },
  {
    id: 'payroll-gap',
    label: 'Payroll gap',
    description: 'A business covers payroll until a big customer pays.',
    mode: 'cost-only',
    amount: '80000',
    termMonths: '3',
    revenue: '',
    margin: '',
    protects: '120000',
  },
  {
    id: 'tax-bill',
    label: 'Tax bill',
    description: 'A business pays a tax bill on time to avoid penalties.',
    mode: 'cost-only',
    amount: '60000',
    termMonths: '6',
    revenue: '',
    margin: '',
    protects: '',
  },
]

export const PAYOFF_DEFAULTS = {
  amount: PAYOFF_SITUATIONS[0].amount,
  termMonths: PAYOFF_SITUATIONS[0].termMonths,
  revenue: PAYOFF_SITUATIONS[0].revenue,
  margin: PAYOFF_SITUATIONS[0].margin,
  offerPricing: 'factor' as 'factor' | 'apr',
  offerRate: '',
  offerFeePct: '',
}
