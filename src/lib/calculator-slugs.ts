/** Every calculator page. Kept apart from the page copy so the Discover form can allow-list a slug without loading it. */
export const CALCULATOR_SLUGS = [
  'alternative-funding-roi-calculator',
  'merchant-cash-advance-roi-calculator',
  'revenue-based-financing-roi-calculator',
  'invoice-factoring-roi-calculator',
  'asset-based-lending-roi-calculator',
  'equipment-financing-roi-calculator',
  'purchase-order-financing-roi-calculator',
  'bridge-loan-roi-calculator',
  'sba-loan-roi-calculator',
  'business-line-of-credit-roi-calculator',
  'inventory-financing-roi-calculator',
  'bank-loan-vs-merchant-cash-advance-calculator',
  'factor-rate-to-apr',
  'total-cost-of-a-loan',
  'compare-offers',
  'invoice-factoring-cost',
] as const

export type CalculatorSlug = (typeof CALCULATOR_SLUGS)[number]
