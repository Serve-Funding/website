'use client'

import { useMemo, useState } from 'react'
import { FACTOR_DEFAULTS, FACTOR_EXAMPLES, type FactorExample } from '@/lib/calculator-defaults'
import type { CalculatorPrefill } from '@/lib/calculator-prefill'
import { buildSummary } from '@/lib/calculator-context'
import {
  checkOffer,
  formatApr,
  formatCentsPerDollar,
  formatMoney,
  formatMoneyCents,
  formatPct,
  FREQUENCY_LABEL,
  parseNumber,
  priceOffer,
  type Frequency,
  type OfferInput,
} from '@/lib/finance-math'
import { FEE_FIELD } from '@/data/calculator-ranges'
import { CalculatorCta, ExampleChips, FrequencyField, NumberField, Notice, OfferInHand, Stat, useCalculatorUsage } from './calc-ui'

const SLUG = 'factor-rate-to-apr'
const TABLE_TERMS = [3, 6, 12]
const TABLE_FREQS: Frequency[] = ['daily', 'weekly', 'monthly']

export function FactorRateCalculator({ prefill }: { prefill?: CalculatorPrefill }) {
  const touch = useCalculatorUsage(SLUG)
  const v = prefill?.values ?? {}
  const [funding, setFunding] = useState(v.funding ?? FACTOR_DEFAULTS.funding)
  const [factor, setFactor] = useState(v.factor ?? FACTOR_DEFAULTS.factor)
  const [termMonths, setTermMonths] = useState(v.termMonths ?? FACTOR_DEFAULTS.termMonths)
  const [freq, setFreq] = useState<Frequency>(v.freq ?? FACTOR_DEFAULTS.freq)
  const [feePct, setFeePct] = useState(v.feePct ?? FACTOR_DEFAULTS.feePct)
  const [revenue, setRevenue] = useState(v.revenue ?? FACTOR_DEFAULTS.revenue)

  const on = <T,>(set: (v: T) => void) => (v: T) => {
    touch()
    set(v)
  }

  const load = (e: FactorExample) => {
    touch()
    setFunding(e.funding)
    setFactor(e.factor)
    setTermMonths(e.termMonths)
    setFreq(e.freq)
    setFeePct(e.feePct)
    setRevenue(e.revenue)
  }

  const input: OfferInput = {
    funding: parseNumber(funding),
    factor: parseNumber(factor),
    feePct: feePct.trim() === '' ? 0 : parseNumber(feePct) / 100,
    termMonths: parseNumber(termMonths),
    freq,
    monthlyRevenue: revenue.trim() === '' ? undefined : parseNumber(revenue),
  }
  const problem = checkOffer(input)
  const result = problem ? null : priceOffer(input)

  const table = useMemo(() => {
    if (!result) return null
    return TABLE_TERMS.map(months => ({
      months,
      cells: TABLE_FREQS.map(f =>
        priceOffer({ funding: input.funding, factor: input.factor, feePct: input.feePct, termMonths: months, freq: f }),
      ),
    }))
    // input is rebuilt each render; its parts are the real dependencies
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, input.funding, input.factor, input.feePct])

  const summary = result
    ? buildSummary('Factor Rate to APR', `${formatMoney(input.funding)} advance at ${factor} factor, ${freq} over ${termMonths} months`, [
        `repay ${formatMoney(result.payback)}`,
        `about ${formatApr(result.apr)} APR`,
      ])
    : null

  return (
    <div>
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-5">
          <ExampleChips examples={FACTOR_EXAMPLES.map(e => ({ label: e.label, onSelect: () => load(e) }))} />
          <NumberField id="fr-funding" label="Advance amount" prefix="$" value={funding} onChange={on(setFunding)} />
          <NumberField id="fr-factor" label="Factor rate" range="factor" value={factor} onChange={on(setFactor)} />
          <NumberField id="fr-term" label="Term in months" range="factorTerm" value={termMonths} onChange={on(setTermMonths)} />
          <FrequencyField name="fr-freq" value={freq} onChange={on(setFreq)} />
          <NumberField id="fr-fee" label={FEE_FIELD.label} suffix="%" range="fee" hint={FEE_FIELD.caption} value={feePct} onChange={on(setFeePct)} />
          <NumberField id="fr-revenue" label="Monthly revenue (optional)" prefix="$" value={revenue} onChange={on(setRevenue)} hint="Shows payments as a share of revenue." />
        </div>

        <div aria-live="polite" className="space-y-4">
          {!result ? (
            <Notice>{problem}</Notice>
          ) : (
            <>
              <dl className="grid gap-3 sm:grid-cols-2">
                <Stat label="Cash you receive" value={formatMoney(result.net)} />
                <Stat label="Total you repay" value={formatMoney(result.payback)} />
                <Stat label="Cost of the money" value={formatMoney(result.cost)} sub={`${formatCentsPerDollar(result.centsPerDollar)} per dollar received`} />
                <Stat label="Estimated APR" value={formatApr(result.apr)} />
                <Stat
                  label={`${FREQUENCY_LABEL[result.freq].adjective[0].toUpperCase()}${FREQUENCY_LABEL[result.freq].adjective.slice(1)} payment`}
                  value={formatMoneyCents(result.payment)}
                  sub={`${result.payments.toLocaleString('en-US')} payments`}
                />
                {result.pctOfRevenue !== null && (
                  <Stat label="Share of monthly revenue" value={formatPct(result.pctOfRevenue, 1)} />
                )}
              </dl>
              <OfferInHand slug={SLUG} summary={summary} />
            </>
          )}
        </div>
      </div>

      {table && (
        <div className="mt-10">
          <h3 className="mb-1 text-xl font-semibold text-[#323b1e]">Same factor, different yearly rates</h3>
          <p className="mb-3 text-sm text-gray-600">
            Estimated APR at a {parseNumber(factor).toFixed(2)} factor. Only the timing changes.
          </p>
          <div className="overflow-x-auto rounded-xl border border-gray-200">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Estimated APR by term and payment frequency</caption>
              <thead className="bg-gray-50 text-[#323b1e]">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Term</th>
                  {TABLE_FREQS.map(f => (
                    <th key={f} scope="col" className="px-4 py-3 font-semibold">
                      Paid {FREQUENCY_LABEL[f].adjective}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {table.map(row => (
                  <tr key={row.months}>
                    <th scope="row" className="px-4 py-3 font-semibold text-[#323b1e]">{row.months} months</th>
                    {row.cells.map((c, i) => (
                      <td key={TABLE_FREQS[i]} className="px-4 py-3 text-gray-800">{c ? formatApr(c.apr) : 'n/a'}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <CalculatorCta slug={SLUG} amount={result ? input.funding : null} summary={summary} />
    </div>
  )
}
