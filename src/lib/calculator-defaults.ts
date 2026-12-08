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
