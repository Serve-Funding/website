import { formatApr, formatMoney, formatMoneyCents, parseNumber, priceOffer } from '@/lib/finance-math'
import { FACTOR_DEFAULTS } from '@/lib/calculator-defaults'

/** Worked example: two short sentences, computed from the same library and defaults the calculator starts with. */
export function workedExample(slug: string): string[] {
  if (slug !== 'factor-rate-to-apr') return []
  const d = FACTOR_DEFAULTS
  const r = priceOffer({
    funding: parseNumber(d.funding),
    factor: parseNumber(d.factor),
    termMonths: parseNumber(d.termMonths),
    freq: d.freq,
  })
  if (!r) return []
  return [
    `A ${formatMoney(r.funding)} advance at a ${d.factor} factor, repaid daily over ${d.termMonths} months, means ${r.payments} payments of ${formatMoneyCents(r.payment)}.`,
    `You repay ${formatMoney(r.payback)}, so the cost is ${formatMoney(r.cost)}, about ${formatApr(r.apr)} a year.`,
  ]
}
