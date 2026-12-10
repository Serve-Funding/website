'use client'

import { useState } from 'react'
import type { CalculatorPrefill } from '@/lib/calculator-prefill'
import { buildSummary } from '@/lib/calculator-context'
import { formatApr, formatMoney, parseNumber } from '@/lib/finance-math'
import { priceSpectrum, SPECTRUM_DEFAULT_AMOUNT, SPECTRUM_EXPLAINER, SPECTRUM_NOTE, type SpectrumId } from '@/lib/price-spectrum'
import { CalculatorCta, NumberField, Notice, useCalculatorUsage } from './calc-ui'

const SLUG = 'bank-loan-vs-merchant-cash-advance-calculator'

const BAR: Record<SpectrumId, string> = { bank: 'bg-[#9fae78]', serve: 'bg-[#65773d]', advance: 'bg-[#323b1e]' }

export function PriceSpectrumCalculator({ prefill }: { prefill?: CalculatorPrefill }) {
  const touch = useCalculatorUsage(SLUG)
  const [amount, setAmount] = useState(prefill?.values.funding ?? SPECTRUM_DEFAULT_AMOUNT)

  const money = parseNumber(amount)
  const rows = Number.isFinite(money) && money > 0 ? priceSpectrum(money) : null
  const top = rows ? Math.max(...rows.map(r => r.result.apr)) : 1

  const summary = rows
    ? buildSummary('Bank vs Cash Advance', `${formatMoney(money)} needed`, rows.map(r => `${r.label} ${formatApr(r.result.apr)} a year`))
    : null

  return (
    <div>
      <div className="max-w-xs">
        <NumberField
          id="ps-amount"
          label="How much do you need?"
          prefix="$"
          value={amount}
          onChange={v => {
            touch()
            setAmount(v)
          }}
        />
      </div>

      <div aria-live="polite" className="mt-6">
        {!rows ? (
          <Notice>Enter the amount you need, greater than zero.</Notice>
        ) : (
          <>
            <ul className="divide-y divide-gray-200">
              {rows.map(r => (
                <li key={r.id} className="grid gap-x-8 gap-y-2 py-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
                  <div>
                    <h3 className="text-lg font-semibold text-[#323b1e]">{r.label}</h3>
                    <p className="text-sm text-gray-600">{r.structure}</p>
                    <p className="mt-2 text-sm text-gray-800">{r.why}</p>
                  </div>
                  <div>
                    <div className="flex items-baseline justify-between gap-4">
                      <p className="text-3xl font-bold text-[#323b1e]">
                        {formatApr(r.result.apr)}
                        <span className="ml-1 text-sm font-medium text-gray-600">a year</span>
                      </p>
                      <p className="text-sm text-gray-700">
                        <span className="font-semibold text-[#323b1e]">{formatMoney(r.result.cost)}</span> to borrow
                      </p>
                    </div>
                    <div className="mt-2 h-3 rounded-full bg-gray-100" role="img" aria-label={`${r.label}: ${formatApr(r.result.apr)} a year`}>
                      <div className={`h-3 rounded-full ${BAR[r.id]}`} style={{ width: `${Math.max(4, (r.result.apr / top) * 100)}%` }} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-base text-gray-800">{SPECTRUM_EXPLAINER}</p>
            <p className="mt-1 text-xs text-gray-600">{SPECTRUM_NOTE}</p>
          </>
        )}
      </div>

      <CalculatorCta
        slug={SLUG}
        amount={rows ? money : null}
        summary={summary}
        title="Want to know where you would land?"
      />
    </div>
  )
}
