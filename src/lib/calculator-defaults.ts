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
