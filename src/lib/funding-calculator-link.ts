export type FundingCalculatorSlug = 'factor-rate-to-apr' | 'total-cost-of-a-loan' | 'invoice-factoring-cost'

export interface FundingCalculatorLink {
  calculator: FundingCalculatorSlug
  href: string
  amount: number
  example: string
}

type Plan =
  | { calculator: 'total-cost-of-a-loan'; months: number }
  | { calculator: 'invoice-factoring-cost' }
  | { calculator: 'factor-rate-to-apr' }
  | { calculator: null; reason: string }

const loan = (months: number): Plan => ({ calculator: 'total-cost-of-a-loan', months })

// Every fundingType in src/data/fundingData.ts needs an entry; scripts/verify-funding-links.ts enforces it.
export const FUNDING_TYPE_PLANS: Record<string, Plan> = {
  'Subordinated Term Loan': loan(24),
  'Term Loan': loan(36),
  'Asset Purchase Loan': loan(36),
  'Equipment Financing': loan(36),
  'Bridge Loan': loan(12),
  'Bridge Financing': loan(12),
  'Payroll Bridge Loan': loan(12),
  'Working Capital Loan': loan(12),
  'Working Capital + SBA': loan(12),
  'Working Capital + AR Line': loan(12),
  'Inventory Financing': loan(12),
  'Asset-Based Line of Credit': loan(12),
  'Revenue-Based Bridge Loan': { calculator: 'factor-rate-to-apr' },
  'MCA Refinance': { calculator: 'factor-rate-to-apr' },
  'Preferred Equity (Multi-Tranche)': { calculator: null, reason: 'equity has no APR or cost-of-funds calculator' },
  'Purchase Order Financing': { calculator: null, reason: 'PO financing is priced per order, not covered by any calculator' },
}

const GENERIC_APR = 11

export function parseFundingAmount(amount: string): number | null {
  const match = /^\$\s*(\d+(?:\.\d+)?)\s*(K|MM|M)?$/i.exec(amount.trim())
  if (!match) return null
  const unit = (match[2] ?? '').toUpperCase()
  const multiplier = unit === 'K' ? 1_000 : unit === 'MM' || unit === 'M' ? 1_000_000 : 1
  const value = Math.round(Number(match[1]) * multiplier)
  return Number.isFinite(value) && value > 0 ? value : null
}

export function fundingCalculatorLink(story: { amount: string; fundingType: string }): FundingCalculatorLink | null {
  const plan = FUNDING_TYPE_PLANS[story.fundingType]
  const amount = parseFundingAmount(story.amount)
  if (!plan || !plan.calculator || amount === null) return null

  const params = new URLSearchParams()
  if (plan.calculator === 'total-cost-of-a-loan') {
    params.set('amount', String(amount))
    params.set('apr', String(GENERIC_APR))
    params.set('months', String(plan.months))
    params.set('fee', '0')
  } else if (plan.calculator === 'invoice-factoring-cost') {
    params.set('invoice', String(amount))
    params.set('advance', '85')
    params.set('fee', '2')
    params.set('days', '45')
  } else {
    params.set('amount', String(amount))
    params.set('factor', '1.25')
    params.set('months', '9')
    params.set('freq', 'weekly')
  }
  params.set('from', 'funding')
  params.set('source', 'funding-story')

  const money = `$${amount.toLocaleString('en-US')}`
  const example =
    plan.calculator === 'total-cost-of-a-loan'
      ? `a ${money} loan at ${GENERIC_APR}% over ${plan.months} months`
      : plan.calculator === 'invoice-factoring-cost'
        ? `a ${money} invoice, an 85% advance, a 2% fee per 30 days and 45 days until the customer pays`
        : `a ${money} advance at a 1.25 factor over 9 months, paid weekly`

  return { calculator: plan.calculator, href: `/calculators/${plan.calculator}?${params.toString()}`, amount, example }
}
