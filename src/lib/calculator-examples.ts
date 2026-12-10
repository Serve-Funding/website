import {
  evaluatePayoff,
  longLoanTotals,
  MORTGAGE,
  formatPct,
  formatMoneyThousands,
  formatApr,
  formatMoney,
  formatMoneyCents,
  parseNumber,
  priceFactoring,
  priceOffer,
  FREQUENCY_LABEL,
  type OfferInput,
} from '@/lib/finance-math'
import { priceSpectrum, SPECTRUM_DEFAULT_AMOUNT } from '@/lib/price-spectrum'
import { exampleValues, getRoiCalculator } from '@/data/roi-calculators'
import { runRoi, type RoiSlug } from '@/lib/roi-models'
import {
  COMPARE_DEFAULTS,
  FACTOR_DEFAULTS,
  FACTORING_DEFAULTS,
  LOAN_DEFAULTS,
  PAYOFF_DEFAULTS,
  type CompareOfferDefaults,
} from '@/lib/calculator-defaults'

export function offerInputFromFields(f: CompareOfferDefaults, monthlyRevenue?: number): OfferInput {
  const rate = parseNumber(f.rate)
  return {
    funding: parseNumber(f.funding),
    ...(f.pricing === 'factor' ? { factor: rate } : { apr: rate / 100 }),
    feePct: f.feePct === '' ? 0 : parseNumber(f.feePct) / 100,
    termMonths: parseNumber(f.termMonths),
    freq: f.freq,
    monthlyRevenue,
  }
}

/** Worked example: two short sentences, computed from the same library and defaults the calculators start with. */
export function workedExample(slug: string): string[] {
  switch (slug) {
    case 'bank-loan-vs-merchant-cash-advance-calculator': {
      const rows = priceSpectrum(parseNumber(SPECTRUM_DEFAULT_AMOUNT))
      if (!rows) return []
      const [bank, serve, advance] = rows.map(r => r.result)
      return [
        `On ${formatMoney(bank.funding)}, a bank loan runs about ${formatApr(bank.apr)} a year and an advance about ${formatApr(advance.apr)}.`,
        `A Serve-style offer lands near ${formatApr(serve.apr)}, much closer to the bank.`,
      ]
    }
    case 'factor-rate-to-apr': {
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
    case 'alternative-funding-roi-calculator': {
      const d = PAYOFF_DEFAULTS
      const input = {
        amount: parseNumber(d.amount),
        termMonths: parseNumber(d.termMonths),
        revenue: parseNumber(d.revenue),
        margin: parseNumber(d.margin) / 100,
      }
      const r = evaluatePayoff(input)
      if (!r) return []
      const [bank, , advance] = r.structures
      return [
        `A manufacturer needs ${formatMoney(input.amount)} for ${d.termMonths} months to fill a ${formatMoney(input.revenue)} order at ${d.margin}% margin: about ${formatMoney(r.profit)} of profit.`,
        `A ${bank.label.toLowerCase()} leaves ${formatMoney(bank.netGain)}; a ${advance.label.toLowerCase()} leaves ${formatMoney(advance.netGain)} and needs ${formatPct(advance.breakEvenMargin, 0)} margin to break even.`,
      ]
    }
    case 'total-cost-of-a-loan': {
      const house = longLoanTotals(MORTGAGE.principal, MORTGAGE.apr, MORTGAGE.years * 12)
      if (!house) return []
      return [
        `A ${formatMoney(MORTGAGE.principal)} mortgage at ${MORTGAGE.apr * 100}% over ${MORTGAGE.years} years is ${formatMoneyCents(house.payment)} a month and repays about ${formatMoneyThousands(house.payback)}.`,
        `The extra, about ${formatMoneyThousands(house.cost)}, is the cost of the money. A business loan works the same way.`,
      ]
    }
    case 'compare-offers': {
      const revenue = parseNumber(COMPARE_DEFAULTS.revenue)
      const priced = COMPARE_DEFAULTS.offers.slice(0, 2).map(o => ({ o, r: priceOffer(offerInputFromFields(o, revenue)) }))
      if (priced.some(p => !p.r)) return []
      const describe = ({ o, r }: (typeof priced)[number], label: string) => {
        const res = r!
        const pricing = o.pricing === 'factor' ? `a ${o.rate} factor` : `${o.rate}% APR`
        return `${label} (${pricing}, ${o.termMonths} months) costs ${formatMoney(res.cost)}, about ${formatApr(res.apr)} a year`
      }
      const [a, b] = priced
      const cheaperYear = a.r!.apr < b.r!.apr ? 'A' : 'B'
      const fewerDollars = a.r!.cost < b.r!.cost ? 'A' : 'B'
      return [
        `On ${formatMoney(a.r!.funding)}: ${describe(a, 'Offer A')}; ${describe(b, 'Offer B')}.`,
        cheaperYear === fewerDollars
          ? `Offer ${cheaperYear} is cheaper on both measures.`
          : `Offer ${cheaperYear} has the lower yearly rate, but Offer ${fewerDollars} costs fewer dollars in total.`,
      ]
    }
    case 'invoice-factoring-cost': {
      const d = FACTORING_DEFAULTS
      const days = parseNumber(d.daysOpen)
      const r = priceFactoring({
        invoice: parseNumber(d.invoice),
        advancePct: parseNumber(d.advancePct) / 100,
        feePctPer30: parseNumber(d.feePctPer30) / 100,
        daysOpen: days,
      })
      if (!r) return []
      return [
        `A ${formatMoney(r.invoice)} invoice with an ${d.advancePct}% advance and a ${d.feePctPer30}% fee per 30 days, paid in ${d.daysOpen} days, advances ${formatMoney(r.advance)} today.`,
        `The fee is ${formatMoney(r.fee)}, the rebate ${formatMoney(r.rebate)}, and the fee works out to about ${formatApr(r.apr)} a year.`,
      ]
    }
    default: {
      const roi = getRoiCalculator(slug)
      if (!roi) return []
      const start = exampleValues(roi)
      const r = runRoi(roi.id as RoiSlug, roi.fields, start)
      return typeof r === 'string' ? [] : roi.example(r, start)
    }
  }
}
