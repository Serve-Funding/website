'use client'

import { useState } from 'react'
import { FACTORING_DEFAULTS } from '@/lib/calculator-defaults'
import {
  checkFactoring,
  factoringSentence,
  formatApr,
  formatCentsPerDollar,
  formatMoney,
  parseNumber,
  priceFactoring,
  type FactoringInput,
} from '@/lib/finance-math'
import { CalculatorCta, NumberField, Notice, Stat, Summary, useCalculatorUsage } from './calc-ui'

const SLUG = 'invoice-factoring-cost'

export function FactoringCalculator() {
  const touch = useCalculatorUsage(SLUG)
  const [invoice, setInvoice] = useState(FACTORING_DEFAULTS.invoice)
  const [advancePct, setAdvancePct] = useState(FACTORING_DEFAULTS.advancePct)
  const [feePct, setFeePct] = useState(FACTORING_DEFAULTS.feePctPer30)
  const [daysOpen, setDaysOpen] = useState(FACTORING_DEFAULTS.daysOpen)

  const on = (set: (v: string) => void) => (v: string) => {
    touch()
    set(v)
  }

  const input: FactoringInput = {
    invoice: parseNumber(invoice),
    advancePct: parseNumber(advancePct) / 100,
    feePctPer30: parseNumber(feePct) / 100,
    daysOpen: parseNumber(daysOpen),
  }
  const problem = checkFactoring(input)
  const r = problem ? null : priceFactoring(input)

  return (
    <div>
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-5">
          <NumberField id="if-invoice" label="Invoice amount" prefix="$" value={invoice} onChange={on(setInvoice)} />
          <NumberField id="if-advance" label="Advance rate" suffix="%" value={advancePct} onChange={on(setAdvancePct)} hint="The share of the invoice you receive up front." />
          <NumberField id="if-fee" label="Fee per 30 days" suffix="%" value={feePct} onChange={on(setFeePct)} hint="Charged on the invoice for every 30 days it stays open." />
          <NumberField id="if-days" label="Days until your customer pays" value={daysOpen} onChange={on(setDaysOpen)} />
        </div>

        <div aria-live="polite" className="space-y-4">
          {!r ? (
            <Notice>{problem}</Notice>
          ) : (
            <>
              <Summary>{factoringSentence(r, input.daysOpen)}</Summary>
              <dl className="grid gap-3 sm:grid-cols-2">
                <Stat label="Advance today" value={formatMoney(r.advance)} />
                <Stat label="Fee" value={formatMoney(r.fee)} sub={`${formatCentsPerDollar(r.centsPerDollar)} per dollar advanced`} />
                <Stat label="Rebate when paid" value={formatMoney(r.rebate)} sub="The reserve, after the fee" />
                <Stat label="Annualized cost" value={formatApr(r.apr)} sub="Yearly rate on the advance" />
              </dl>
            </>
          )}
        </div>
      </div>

      <CalculatorCta slug={SLUG} amount={r ? r.advance : null} />
    </div>
  )
}
