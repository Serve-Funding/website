'use client'

import { useState } from 'react'
import { Button } from '@/components/ui'
import { COMPARE_DEFAULTS, COMPARE_EXAMPLE, type CompareOfferDefaults } from '@/lib/calculator-defaults'
import type { CalculatorPrefill } from '@/lib/calculator-prefill'
import { offerInputFromFields } from '@/lib/calculator-examples'
import { buildSummary } from '@/lib/calculator-context'
import { REVENUE_SHARE_WARNING as REVENUE_WARNING } from '@/data/calculator-ranges'
import {
  checkOffer,
  formatApr,
  formatCentsPerDollar,
  formatMoney,
  formatMoneyCents,
  formatPct,
  FREQUENCY_LABEL,
  offerBadges,
  parseNumber,
  priceOffer,
  type OfferResult,
} from '@/lib/finance-math'
import { FEE_FIELD } from '@/data/calculator-ranges'
import { CalculatorCta, ExampleChips, FrequencyField, NumberField, Notice, OfferInHand, Segmented, Stat, useCalculatorUsage } from './calc-ui'

const SLUG = 'compare-offers'
const NAMES = ['A', 'B', 'C']

const BLANK_OFFER: CompareOfferDefaults = COMPARE_DEFAULTS.offers[2]

export function CompareOffersCalculator({ prefill }: { prefill?: CalculatorPrefill }) {
  const touch = useCalculatorUsage(SLUG)
  const [revenue, setRevenue] = useState(prefill?.values.revenue ?? COMPARE_DEFAULTS.revenue)
  const [offers, setOffers] = useState<CompareOfferDefaults[]>(COMPARE_DEFAULTS.offers.slice(0, 2))

  const update = (i: number, patch: Partial<CompareOfferDefaults>) => {
    touch()
    setOffers(prev => prev.map((o, j) => (j === i ? { ...o, ...patch } : o)))
  }

  const monthlyRevenue = revenue.trim() === '' ? undefined : parseNumber(revenue)
  const checked = offers.map(o => {
    const input = offerInputFromFields(o, monthlyRevenue)
    const problem = checkOffer(input)
    return { input, problem, result: problem ? null : priceOffer(input) }
  })
  const badges = offerBadges(checked.map(c => c.result))
  const biggest = Math.max(0, ...checked.map(c => (c.result ? c.result.funding : 0)))
  const priced = checked.flatMap((c, i) => (c.result ? [{ o: offers[i], r: c.result }] : []))
  const summary =
    priced.length > 0
      ? buildSummary(
          'Offer Comparison',
          `${priced.length} offer${priced.length === 1 ? '' : 's'}`,
          priced.map(
            ({ o, r }, i) =>
              `${String.fromCharCode(65 + i)}: ${formatMoney(r.funding)} at ${o.pricing === 'factor' ? `${o.rate} factor` : `${o.rate}% APR`} over ${o.termMonths} months, cost ${formatMoney(r.cost)}, about ${formatApr(r.apr)} a year`,
          ),
        )
      : null

  return (
    <div>
      <div className="mb-6">
        <ExampleChips
          examples={[
            {
              label: 'Load example offers',
              onSelect: () => {
                touch()
                setRevenue(COMPARE_EXAMPLE.revenue)
                setOffers(COMPARE_EXAMPLE.offers.map(o => ({ ...o })))
              },
            },
          ]}
        />
      </div>

      <div className="mb-6 max-w-sm">
        <NumberField
          id="co-revenue"
          label="Monthly revenue (optional)"
          prefix="$"
          value={revenue}
          onChange={v => {
            touch()
            setRevenue(v)
          }}
          hint={`We flag payments above ${REVENUE_WARNING * 100}% of it.`}
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {offers.map((o, i) => {
          const { problem, result } = checked[i]
          const id = `co-${i}`
          const rateLabel = o.pricing === 'factor' ? 'Factor rate' : 'Yearly rate (APR)'
          return (
            <section key={id} aria-labelledby={`${id}-title`} className="rounded-2xl border border-gray-200 p-5">
              <h3 id={`${id}-title`} className="mb-4 text-lg font-semibold text-[#323b1e]">
                Offer {NAMES[i]}
              </h3>
              <div className="space-y-4">
                <Segmented
                  name={`${id}-pricing`}
                  legend="How it is priced"
                  value={o.pricing}
                  options={[
                    { value: 'factor', label: 'Factor rate' },
                    { value: 'apr', label: 'APR' },
                  ]}
                  onChange={pricing => update(i, { pricing, rate: pricing === 'factor' ? '1.30' : '20' })}
                />
                <NumberField id={`${id}-rate`} label={rateLabel} suffix={o.pricing === 'apr' ? '%' : undefined} range={o.pricing === 'factor' ? 'factor' : 'loanApr'} value={o.rate} onChange={rate => update(i, { rate })} />
                <NumberField id={`${id}-funding`} label="Amount" prefix="$" value={o.funding} onChange={funding => update(i, { funding })} />
                <NumberField id={`${id}-term`} label="Term in months" range={o.pricing === 'factor' ? 'factorTerm' : 'loanTerm'} value={o.termMonths} onChange={termMonths => update(i, { termMonths })} />
                <FrequencyField name={`${id}-freq`} value={o.freq} onChange={freq => update(i, { freq })} />
                <NumberField id={`${id}-fee`} label={FEE_FIELD.label} suffix="%" range="fee" hint={i === 0 ? FEE_FIELD.caption : undefined} value={o.feePct} onChange={feePct => update(i, { feePct })} />
              </div>

              <div aria-live="polite" className="mt-5 space-y-3 border-t border-gray-200 pt-5">
                {!result ? (
                  <Notice>{problem}</Notice>
                ) : (
                  <>
                    {badges[i].length > 0 && (
                      <ul className="flex flex-wrap gap-2">
                        {badges[i].map(b => (
                          <li key={b} className="rounded-full bg-[#65773d] px-3 py-1 text-xs font-bold text-white">
                            {b}
                          </li>
                        ))}
                      </ul>
                    )}
                    {result.pctOfRevenue !== null && result.pctOfRevenue > REVENUE_WARNING && (
                      <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                        Payments take {formatPct(result.pctOfRevenue)} of monthly revenue, above {REVENUE_WARNING * 100}%. Check your cash flow.
                      </p>
                    )}
                    <dl className="grid gap-2">
                      <Stat label="Cash you receive" value={formatMoney(result.net)} />
                      <Stat label="Total you repay" value={formatMoney(result.payback)} />
                      <Stat label="Cost of the money" value={formatMoney(result.cost)} sub={`${formatCentsPerDollar(result.centsPerDollar)} per dollar received`} />
                      <Stat label="Estimated APR" value={formatApr(result.apr)} />
                      <Stat
                        label={`${FREQUENCY_LABEL[result.freq].adjective[0].toUpperCase()}${FREQUENCY_LABEL[result.freq].adjective.slice(1)} payment`}
                        value={formatMoneyCents(result.payment)}
                        sub={result.pctOfRevenue !== null ? `${formatPct(result.pctOfRevenue, 1)} of monthly revenue` : undefined}
                      />
                    </dl>
                  </>
                )}
              </div>

              {i === 2 && (
                <div className="mt-4">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      touch()
                      setOffers(prev => prev.slice(0, 2))
                    }}
                  >
                    Remove offer C
                  </Button>
                </div>
              )}
            </section>
          )
        })}
      </div>

      {offers.length < 3 && (
        <div className="mt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              touch()
              setOffers(prev => [...prev, { ...BLANK_OFFER }])
            }}
          >
            Add a third offer
          </Button>
        </div>
      )}

      <div className="mt-6">
        <OfferInHand slug={SLUG} summary={summary} />
      </div>

      <CalculatorCta slug={SLUG} amount={biggest > 0 ? biggest : null} summary={summary} />
    </div>
  )
}
