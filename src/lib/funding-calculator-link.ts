export type FundingCalculatorSlug = 'factor-rate-to-apr'

export interface FundingCalculatorLink {
  calculator: FundingCalculatorSlug
  href: string
  amount: number
  example: string
}

type Plan = { calculator: 'factor-rate-to-apr' } | { calculator: null; reason: string }

const NONE = { calculator: null, reason: 'priced as an interest rate, not a factor rate' } as const

// Every fundingType in src/data/fundingData.ts needs an entry; scripts/verify-funding-links.ts enforces it.
// Only factor-rate products link to the one calculator.
export const FUNDING_TYPE_PLANS: Record<string, Plan> = {
  'Subordinated Term Loan': NONE,
  'Term Loan': NONE,
  'Asset Purchase Loan': NONE,
  'Equipment Financing': NONE,
  'Bridge Loan': NONE,
  'Bridge Financing': NONE,
  'Payroll Bridge Loan': NONE,
  'Working Capital Loan': NONE,
  'Working Capital + SBA': NONE,
  'Working Capital + AR Line': NONE,
  'Inventory Financing': NONE,
  'Asset-Based Line of Credit': NONE,
  'Revenue-Based Bridge Loan': { calculator: 'factor-rate-to-apr' },
  'MCA Refinance': { calculator: 'factor-rate-to-apr' },
  'Preferred Equity (Multi-Tranche)': { calculator: null, reason: 'equity has no APR or cost-of-funds calculator' },
  'Purchase Order Financing': { calculator: null, reason: 'PO financing is priced per order, not covered by any calculator' },
}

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

  const params = new URLSearchParams({ amount: String(amount), factor: '1.25', months: '9', freq: 'weekly', from: 'funding', source: 'funding-story' })
  const example = `a $${amount.toLocaleString('en-US')} advance at a 1.25 factor over 9 months, paid weekly`
  return { calculator: plan.calculator, href: `/calculators/${plan.calculator}?${params.toString()}`, amount, example }
}
