/** Every calculator page. Kept apart from the page copy so the Discover form can allow-list a slug without loading it. */
export const CALCULATOR_SLUGS = ['factor-rate-to-apr'] as const

export type CalculatorSlug = (typeof CALCULATOR_SLUGS)[number]
