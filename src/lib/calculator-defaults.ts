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
  feePctPer30: '2',
  daysOpen: '45',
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
  feePctPer30: '2',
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

export const PAYOFF_SITUATION_IDS = ['big-order', 'inventory', 'equipment', 'slow-payers', 'growth', 'acquisition'] as const
export type PayoffSituationId = (typeof PAYOFF_SITUATION_IDS)[number]

export interface PayoffSituation {
  id: PayoffSituationId
  label: string
  /** One plain sentence, shown after "Example:". */
  description: string
  amount: string
  termMonths: string
  revenue: string
  /** Percent. */
  margin: string
}

/** "What is the money for?" chips. Each loads an editable example, never a quote. */
export const PAYOFF_SITUATIONS: readonly PayoffSituation[] = [
  {
    id: 'big-order',
    label: 'A big order',
    description:
      'A manufacturer has a purchase order from a large customer and needs money to buy materials and build it before the customer pays.',
    amount: '100000',
    termMonths: '6',
    revenue: '250000',
    margin: '20',
  },
  {
    id: 'inventory',
    label: 'Seasonal inventory',
    description: 'A retailer buys inventory ahead of its busy season and sells it through over the following months.',
    amount: '60000',
    termMonths: '6',
    revenue: '150000',
    margin: '35',
  },
  {
    id: 'equipment',
    label: 'Equipment that adds capacity',
    description: 'A business buys a machine that lets it take on more work than it can handle today.',
    amount: '120000',
    termMonths: '24',
    revenue: '200000',
    margin: '30',
  },
  {
    id: 'slow-payers',
    label: 'Slow-paying customers (a cash gap)',
    description:
      'A contractor waits 60 to 90 days on a general contractor to be paid, and needs money for payroll and materials in the meantime.',
    amount: '80000',
    termMonths: '3',
    revenue: '120000',
    margin: '15',
  },
  {
    id: 'growth',
    label: 'A hiring or growth push',
    description: 'A business hires a sales team or opens a new channel, and expects the new revenue to build over a year.',
    amount: '75000',
    termMonths: '12',
    revenue: '150000',
    margin: '20',
  },
  {
    id: 'acquisition',
    label: 'Buying a business or location',
    description: 'An owner buys a competitor or a second location, and counts the revenue it brings over the next two years.',
    amount: '250000',
    termMonths: '24',
    revenue: '600000',
    margin: '15',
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
