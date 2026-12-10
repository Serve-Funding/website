/**
 * The price spectrum: the same money priced three ways, with one typical structure each.
 * Bank: an 11% APR loan (site and meetings). Serve's lenders: the median revenue-based offer in our own
 * deals, payback 1.28 over 18 months (n=15 priced offers). Cash advance: a 1.35 factor daily over 6 months
 * (stated in meetings). Reference structures, not quotes.
 */

import { priceOffer, type OfferInput, type OfferResult } from '@/lib/finance-math'

export type SpectrumId = 'bank' | 'serve' | 'advance'

export interface SpectrumStructure {
  id: SpectrumId
  label: string
  /** One short line: who it is for. */
  why: string
  /** One short line: how it is priced, in the card. */
  structure: string
  pricing: Pick<OfferInput, 'apr' | 'factor' | 'freq' | 'termMonths'>
}

export const SPECTRUM: readonly SpectrumStructure[] = [
  {
    id: 'bank',
    label: 'Bank loan',
    why: 'For strong credit, two or more years in business and collateral. Takes weeks.',
    structure: '11% a year, 36 months',
    pricing: { apr: 0.11, termMonths: 36, freq: 'monthly' },
  },
  {
    id: 'serve',
    label: 'Through Serve',
    why: 'For owners a bank turns down or cannot wait on. The lender takes more risk, so the price is higher. Funds in days.',
    structure: 'Factor 1.28, 18 months',
    pricing: { factor: 1.28, termMonths: 18, freq: 'monthly' },
  },
  {
    id: 'advance',
    label: 'Cash advance',
    why: 'The easiest to get and the fastest. The most expensive, paid back daily.',
    structure: 'Factor 1.35, 6 months',
    pricing: { factor: 1.35, termMonths: 6, freq: 'daily' },
  },
]

export const SPECTRUM_DEFAULT_AMOUNT = '250000'
export const SPECTRUM_EXPLAINER = 'Banks price for the safest borrowers. If a bank says no, the price moves up because the risk does. A cash advance shows how far up it can go.'
export const SPECTRUM_NOTE = 'Typical structures, not quotes.'

export interface SpectrumRow extends SpectrumStructure {
  result: OfferResult
}

export function priceSpectrum(amount: number): SpectrumRow[] | null {
  const rows: SpectrumRow[] = []
  for (const s of SPECTRUM) {
    const result = priceOffer({ funding: amount, ...s.pricing })
    if (!result) return null
    rows.push({ ...s, result })
  }
  return rows
}
