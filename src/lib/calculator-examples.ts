import {
  evaluatePayoff,
  longLoanTotals,
  MORTGAGE,
  formatPct,
  formatMoneyThousands,
  factorRateSentence,
  factoringSentence,
  formatApr,
  formatMoney,
  formatMoneyCents,
  loanSentence,
  parseNumber,
  priceFactoring,
  priceOffer,
  FREQUENCY_LABEL,
  type OfferInput,
} from '@/lib/finance-math'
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

/** Worked-example paragraphs, computed from the same library and defaults the calculators start with. */
export function workedExample(slug: string): string[] {
  switch (slug) {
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
        `Take a ${formatMoney(r.funding)} advance at a ${d.factor} factor rate, repaid daily over ${d.termMonths} months. That is ${r.payments} payments of ${formatMoneyCents(r.payment)}.`,
        factorRateSentence(r),
      ]
    }
    case 'will-the-money-pay-for-itself': {
      const d = PAYOFF_DEFAULTS
      const input = {
        amount: parseNumber(d.amount),
        termMonths: parseNumber(d.termMonths),
        revenue: parseNumber(d.revenue),
        margin: parseNumber(d.margin) / 100,
      }
      const r = evaluatePayoff(input)
      const slow = evaluatePayoff(input, 'lower-revenue')
      if (!r || !slow) return []
      const [bank, , advance] = r.structures
      const slowAdvance = slow.structures[2]
      return [
        `A manufacturer has a purchase order. It needs ${formatMoney(input.amount)} for ${d.termMonths} months to build it, and the order brings in ${formatMoney(input.revenue)} at a ${d.margin}% margin, so about ${formatMoney(r.profit)} of profit before financing.`,
        `A ${bank.label.toLowerCase()} would cost about ${formatMoney(bank.cost)} over those months, which leaves ${formatMoney(bank.netGain)}. A ${advance.label.toLowerCase()} would cost ${formatMoney(advance.cost)}, which leaves ${formatMoney(advance.netGain)}. The money pays for itself either way, but the cash advance needs ${formatPct(advance.breakEvenMargin, 0)} margin just to break even.`,
        `Now pressure-test it. If the customer takes 20% less, profit falls to ${formatMoney(slow.profit)} and the cash advance leaves ${formatMoney(slowAdvance.netGain)}. That is why the tool lets you try what goes wrong before you decide.`,
      ]
    }
    case 'total-cost-of-a-loan': {
      const d = LOAN_DEFAULTS
      const r = priceOffer({
        funding: parseNumber(d.funding),
        apr: parseNumber(d.apr) / 100,
        termMonths: parseNumber(d.termMonths),
        freq: 'monthly',
      })
      const house = longLoanTotals(MORTGAGE.principal, MORTGAGE.apr, MORTGAGE.years * 12)
      if (!r || !house) return []
      return [
        `A house is the familiar case. Take a ${formatMoney(MORTGAGE.principal)} mortgage at ${MORTGAGE.apr * 100}% over ${MORTGAGE.years} years. The payment is ${formatMoneyCents(house.payment)} a month, and you pay back about ${formatMoneyThousands(house.payback)}. The extra, about ${formatMoneyThousands(house.cost)}, is the cost of the money.`,
        `A business loan works the same way. Take a ${formatMoney(r.funding)} loan at ${d.apr}% over ${d.termMonths} months. The payment is ${formatMoneyCents(r.payment)} a month.`,
        loanSentence(r),
      ]
    }
    case 'compare-offers': {
      const revenue = parseNumber(COMPARE_DEFAULTS.revenue)
      const priced = COMPARE_DEFAULTS.offers.slice(0, 2).map(o => ({ o, r: priceOffer(offerInputFromFields(o, revenue)) }))
      if (priced.some(p => !p.r)) return []
      const describe = ({ o, r }: (typeof priced)[number], label: string) => {
        const res = r!
        const pricing = o.pricing === 'factor' ? `a ${o.rate} factor rate` : `${o.rate}% APR`
        return `${label} is ${formatMoney(res.funding)} at ${pricing} over ${o.termMonths} months, paid ${FREQUENCY_LABEL[o.freq].adjective}. You repay ${formatMoney(res.payback)}, which is ${formatMoney(res.cost)} of cost and about ${formatApr(res.apr)} a year.`
      }
      const [a, b] = priced
      const cheaperYear = a.r!.apr < b.r!.apr ? 'A' : 'B'
      const fewerDollars = a.r!.cost < b.r!.cost ? 'A' : 'B'
      return [
        describe(a, 'Offer A'),
        describe(b, 'Offer B'),
        cheaperYear === fewerDollars
          ? `Offer ${cheaperYear} is cheaper on both measures.`
          : `Offer ${cheaperYear} has the lower yearly rate, but Offer ${fewerDollars} costs fewer dollars in total. Both numbers matter, and so does how each one fits your cash flow.`,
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
        `Take a ${formatMoney(r.invoice)} invoice with an ${d.advancePct}% advance and a ${d.feePctPer30}% fee for every 30 days it stays open. Your customer pays in ${d.daysOpen} days.`,
        factoringSentence(r, days),
      ]
    }
    default:
      return []
  }
}
