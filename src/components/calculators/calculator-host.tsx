'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { parsePrefill, FUNDING_NOTE, type CalculatorPrefill } from '@/lib/calculator-prefill'
import { FactorRateCalculator } from './factor-rate-calculator'
import { LoanCostCalculator } from './loan-cost-calculator'
import { CompareOffersCalculator } from './compare-offers-calculator'
import { FactoringCalculator } from './factoring-calculator'
import { PayoffCalculator } from './payoff-calculator'
import { PriceSpectrumCalculator } from './price-spectrum-calculator'
import { ProductRoiCalculator } from './product-roi-calculator'
import { ROI_SLUGS, type RoiSlug } from '@/lib/roi-models'

type Tool = (props: { prefill?: CalculatorPrefill }) => React.JSX.Element

const roiTool = (slug: RoiSlug): Tool => {
  const RoiTool: Tool = ({ prefill }) => <ProductRoiCalculator slug={slug} prefill={prefill} />
  return RoiTool
}

const TOOLS: Record<string, Tool> = {
  ...Object.fromEntries(ROI_SLUGS.map(slug => [slug, roiTool(slug)])),
  'alternative-funding-roi-calculator': PayoffCalculator,
  'bank-loan-vs-merchant-cash-advance-calculator': PriceSpectrumCalculator,
  'factor-rate-to-apr': FactorRateCalculator,
  'total-cost-of-a-loan': LoanCostCalculator,
  'compare-offers': CompareOffersCalculator,
  'invoice-factoring-cost': FactoringCalculator,
}

function PrefilledTool({ slug }: { slug: string }) {
  const params = useSearchParams()
  const Tool = TOOLS[slug]
  const prefill = parsePrefill(slug, params)
  return (
    <>
      {prefill.fromFunding && (
        <p role="note" className="mb-5 rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700">
          {FUNDING_NOTE}
        </p>
      )}
      <Tool prefill={prefill} />
    </>
  )
}

/** Renders the tool with defaults on the server, then restarts it from the URL once the query string is known. */
export function CalculatorHost({ slug }: { slug: string }) {
  const Tool = TOOLS[slug]
  if (!Tool) return null
  return (
    <Suspense fallback={<Tool />}>
      <PrefilledTool slug={slug} />
    </Suspense>
  )
}
