'use client'

import { useState } from 'react'
import { LOAN_DEFAULTS } from '@/lib/calculator-defaults'
import {
  checkOffer,
  formatApr,
  formatMoney,
  formatMoneyCents,
  loanSentence,
  parseNumber,
  priceOffer,
  type OfferInput,
} from '@/lib/finance-math'
import { CalculatorCta, CostBar, NumberField, Notice, Stat, Summary, useCalculatorUsage } from './calc-ui'

const SLUG = 'total-cost-of-a-loan'

export function LoanCostCalculator() {
  const touch = useCalculatorUsage(SLUG)
  const [funding, setFunding] = useState(LOAN_DEFAULTS.funding)
  const [apr, setApr] = useState(LOAN_DEFAULTS.apr)
  const [termMonths, setTermMonths] = useState(LOAN_DEFAULTS.termMonths)
  const [feePct, setFeePct] = useState(LOAN_DEFAULTS.feePct)

  const on = (set: (v: string) => void) => (v: string) => {
    touch()
    set(v)
  }

  const input: OfferInput = {
    funding: parseNumber(funding),
    apr: parseNumber(apr) / 100,
    feePct: feePct.trim() === '' ? 0 : parseNumber(feePct) / 100,
    termMonths: parseNumber(termMonths),
    freq: 'monthly',
  }
  const problem = checkOffer(input)
  const r = problem ? null : priceOffer(input)

  return (
    <div>
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-5">
          <NumberField id="lc-funding" label="Loan amount" prefix="$" value={funding} onChange={on(setFunding)} />
          <NumberField id="lc-apr" label="Yearly interest rate (APR)" suffix="%" value={apr} onChange={on(setApr)} />
          <NumberField id="lc-term" label="Term in months" value={termMonths} onChange={on(setTermMonths)} hint="120 months is 10 years." />
          <NumberField id="lc-fee" label="Upfront fee (optional)" suffix="%" value={feePct} onChange={on(setFeePct)} hint="Taken out of the loan before the cash reaches you." />
        </div>

        <div aria-live="polite" className="space-y-4">
          {!r ? (
            <Notice>{problem}</Notice>
          ) : (
            <>
              <Summary>{loanSentence(r)}</Summary>
              <CostBar received={r.net} cost={r.cost} receivedLabel={r.fee > 0 ? 'Cash you receive' : 'What you borrow'} />
              <dl className="grid gap-3 sm:grid-cols-2">
                <Stat label="Monthly payment" value={formatMoneyCents(r.payment)} sub={`${r.payments.toLocaleString('en-US')} payments`} />
                <Stat label="Total you repay" value={formatMoney(r.payback)} />
                <Stat label="Total interest" value={formatMoney(r.interest)} />
                {r.fee > 0 && <Stat label="Upfront fee" value={formatMoney(r.fee)} />}
                {r.fee > 0 && <Stat label="Effective yearly rate" value={formatApr(r.apr)} sub="On the cash you actually receive" />}
              </dl>
            </>
          )}
        </div>
      </div>

      <CalculatorCta slug={SLUG} amount={r ? input.funding : null} />
    </div>
  )
}
