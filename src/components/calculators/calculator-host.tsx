'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { parsePrefill, FUNDING_NOTE } from '@/lib/calculator-prefill'
import { FactorRateCalculator } from './factor-rate-calculator'

const SLUG = 'factor-rate-to-apr'

function PrefilledTool() {
  const params = useSearchParams()
  const prefill = parsePrefill(SLUG, params)
  return (
    <>
      {prefill.fromFunding && (
        <p role="note" className="mb-5 rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700">
          {FUNDING_NOTE}
        </p>
      )}
      <FactorRateCalculator prefill={prefill} />
    </>
  )
}

/** Renders the tool with defaults on the server, then restarts it from the URL once the query string is known. */
export function CalculatorHost() {
  return (
    <Suspense fallback={<FactorRateCalculator />}>
      <PrefilledTool />
    </Suspense>
  )
}
