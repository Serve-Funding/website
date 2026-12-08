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
