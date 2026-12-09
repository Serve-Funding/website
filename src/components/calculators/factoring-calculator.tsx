'use client'

import { useState } from 'react'
import { FACTORING_DEFAULTS, FACTORING_EXAMPLES, type FactoringExample } from '@/lib/calculator-defaults'
import type { CalculatorPrefill } from '@/lib/calculator-prefill'
import { buildSummary } from '@/lib/calculator-context'
import {
  checkFactoring,
  formatApr,
  formatCentsPerDollar,
  formatMoney,
  parseNumber,
  priceFactoring,
  type FactoringInput,
} from '@/lib/finance-math'
import { CalculatorCta, ExampleChips, NumberField, Notice, OfferInHand, Stat, useCalculatorUsage } from './calc-ui'

const SLUG = 'invoice-factoring-cost'

export function FactoringCalculator({ prefill }: { prefill?: CalculatorPrefill }) {
  const touch = useCalculatorUsage(SLUG)
  const v = prefill?.values ?? {}
  const [invoice, setInvoice] = useState(v.invoice ?? FACTORING_DEFAULTS.invoice)
  const [advancePct, setAdvancePct] = useState(v.advancePct ?? FACTORING_DEFAULTS.advancePct)
  const [feePct, setFeePct] = useState(v.feePctPer30 ?? FACTORING_DEFAULTS.feePctPer30)
  const [daysOpen, setDaysOpen] = useState(v.daysOpen ?? FACTORING_DEFAULTS.daysOpen)

  const on = (set: (v: string) => void) => (v: string) => {
    touch()
    set(v)
  }

  const load = (e: FactoringExample) => {
    touch()
    setInvoice(e.invoice)
    setAdvancePct(e.advancePct)
    setFeePct(e.feePctPer30)
    setDaysOpen(e.daysOpen)
  }

  const input: FactoringInput = {
    invoice: parseNumber(invoice),
    advancePct: parseNumber(advancePct) / 100,
    feePctPer30: parseNumber(feePct) / 100,
    daysOpen: parseNumber(daysOpen),
  }
  const problem = checkFactoring(input)
  const r = problem ? null : priceFactoring(input)

  const summary = r
    ? buildSummary('Invoice Factoring Cost', `${formatMoney(input.invoice)} invoice, ${advancePct}% advance, ${feePct}% per 30 days, paid in ${daysOpen} days`, [
        `fee ${formatMoney(r.fee)}`,
        `about ${formatApr(r.apr)} a year`,
      ])
    : null

  return (
    <div>
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-5">
          <ExampleChips examples={FACTORING_EXAMPLES.map(e => ({ label: e.label, onSelect: () => load(e) }))} />
          <NumberField id="if-invoice" label="Invoice amount" prefix="$" value={invoice} onChange={on(setInvoice)} />
          <NumberField id="if-advance" label="Advance rate" suffix="%" range="advanceRate" value={advancePct} onChange={on(setAdvancePct)} />
          <NumberField id="if-fee" label="Fee per 30 days" suffix="%" range="factoringFee" value={feePct} onChange={on(setFeePct)} />
          <NumberField id="if-days" label="Days until your customer pays" range="daysToPay" value={daysOpen} onChange={on(setDaysOpen)} />
        </div>

        <div aria-live="polite" className="space-y-4">
          {!r ? (
            <Notice>{problem}</Notice>
          ) : (
            <>
              <dl className="grid gap-3 sm:grid-cols-2">
                <Stat label="Advance today" value={formatMoney(r.advance)} />
                <Stat label="Fee" value={formatMoney(r.fee)} sub={`${formatCentsPerDollar(r.centsPerDollar)} per dollar advanced`} />
                <Stat label="Rebate when paid" value={formatMoney(r.rebate)} sub="The reserve" />
                <Stat label="Annualized cost" value={formatApr(r.apr)} sub="On the advance" />
              </dl>
              <OfferInHand slug={SLUG} summary={summary} />
            </>
          )}
        </div>
      </div>

      <CalculatorCta slug={SLUG} amount={r ? r.advance : null} summary={summary} />
    </div>
  )
}
