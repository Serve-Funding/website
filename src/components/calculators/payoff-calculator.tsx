'use client'

import { useState } from 'react'
import { PAYOFF_DEFAULTS, PAYOFF_SITUATIONS, type PayoffSituation } from '@/lib/calculator-defaults'
import type { CalculatorPrefill } from '@/lib/calculator-prefill'
import { buildSummary } from '@/lib/calculator-context'
import { FEE_FIELD } from '@/data/calculator-ranges'
import { ASSUMPTION_LINE, COST_ONLY_LINE, SITUATION_GROUP, costOnlySummary } from '@/lib/roi-models'
import {
  checkCostOnly,
  checkOffer,
  checkPayoff,
  evaluateCostOnly,
  evaluatePayoff,
  formatCentsRange,
  formatMoney,
  formatPct,
  parseNumber,
  type PayoffInput,
  type PayoffScenario,
  type YourOffer,
} from '@/lib/finance-math'
import {
  CalculatorCta,
  CostChip,
  ExampleChips,
  Group,
  NumberField,
  Notice,
  OfferInHand,
  Segmented,
  SelectField,
  Stat,
  VerdictChip,
  useCalculatorUsage,
} from './calc-ui'

const SLUG = 'alternative-funding-roi-calculator'

const SCENARIOS: ReadonlyArray<{ value: PayoffScenario; label: string }> = [
  { value: 'planned', label: 'As planned' },
  { value: 'lower-revenue', label: 'Revenue 20% lower' },
  { value: 'late-payment', label: 'Customer pays 30 days late' },
]

const COST_SCENARIOS: ReadonlyArray<{ value: PayoffScenario; label: string }> = [
  { value: 'planned', label: 'As planned' },
  { value: 'late-payment', label: 'Takes 1 month longer' },
]

const signed = (n: number) => (n < 0 ? `-${formatMoney(-n)}` : formatMoney(n))

function pctRange(min: number, max: number): string {
  const lo = formatPct(min, 1)
  const hi = formatPct(max, 1)
  return lo === hi ? lo : `${lo}–${hi}`
}

function moneyRange(min: number, max: number, fmt: (n: number) => string): string {
  const lo = fmt(min)
  const hi = fmt(max)
  return lo === hi ? lo : `${lo}–${hi}`
}

export function PayoffCalculator({ prefill }: { prefill?: CalculatorPrefill }) {
  const touch = useCalculatorUsage(SLUG)
  const v = prefill?.values ?? {}
  const startSituation = v.situation ?? (Object.keys(v).length === 0 ? 'big-order' : null)

  const [situation, setSituation] = useState<string | null>(startSituation)
  const [mode, setMode] = useState<PayoffSituation['mode']>(PAYOFF_SITUATIONS.find(s => s.id === startSituation)?.mode ?? 'return')
  const [protects, setProtects] = useState(v.protects ?? '')
  const [amount, setAmount] = useState(v.funding ?? PAYOFF_DEFAULTS.amount)
  const [termMonths, setTermMonths] = useState(v.termMonths ?? PAYOFF_DEFAULTS.termMonths)
  const [revenue, setRevenue] = useState(v.revenue ?? PAYOFF_DEFAULTS.revenue)
  const [margin, setMargin] = useState(v.margin ?? PAYOFF_DEFAULTS.margin)
  const [scenario, setScenario] = useState<PayoffScenario>('planned')
  const [offerPricing, setOfferPricing] = useState(PAYOFF_DEFAULTS.offerPricing)
  const [offerRate, setOfferRate] = useState(PAYOFF_DEFAULTS.offerRate)
  const [offerFee, setOfferFee] = useState(PAYOFF_DEFAULTS.offerFeePct)
  const [offerOpen, setOfferOpen] = useState(false)

  const on = (set: (v: string) => void) => (value: string) => {
    touch()
    set(value)
  }

  const load = (s: PayoffSituation) => {
    touch()
    setSituation(s.id)
    setMode(s.mode)
    setProtects(s.protects)
    setAmount(s.amount)
    setTermMonths(s.termMonths)
    setRevenue(s.revenue)
    setMargin(s.margin)
    setScenario('planned')
  }
  const active = PAYOFF_SITUATIONS.find(s => s.id === situation)

  const input: PayoffInput = {
    amount: parseNumber(amount),
    termMonths: parseNumber(termMonths),
    revenue: parseNumber(revenue),
    margin: parseNumber(margin) / 100,
  }
  const costOnly = mode === 'cost-only'
  const costInput = { amount: input.amount, termMonths: input.termMonths, protects: protects.trim() === '' ? 0 : parseNumber(protects) }
  const problem = costOnly ? checkCostOnly(costInput) : checkPayoff(input)

  let offer: YourOffer | null = null
  let offerProblem: string | null = null
  if (!problem && offerRate.trim() !== '') {
    const rate = parseNumber(offerRate)
    const feePct = offerFee.trim() === '' ? 0 : parseNumber(offerFee) / 100
    const pricing = offerPricing === 'factor' ? { factor: rate } : { apr: rate / 100 }
    offerProblem = checkOffer({
      funding: input.amount,
      termMonths: input.termMonths,
      freq: offerPricing === 'factor' ? 'daily' : 'monthly',
      feePct,
      ...pricing,
    })
    if (!offerProblem) offer = { pricing: offerPricing, rate: offerPricing === 'factor' ? rate : rate / 100, feePct }
  }

  const result = problem || costOnly ? null : evaluatePayoff(input, scenario, offer)
  const costResult = problem || !costOnly ? null : evaluateCostOnly(costInput, scenario, offer)
  const rows = result ? [...result.structures, ...(result.offer ? [result.offer] : [])] : []
  const costRows = costResult ? [...costResult.structures, ...(costResult.offer ? [costResult.offer] : [])] : []
  const gains = result ? result.structures.map(s => s.netGain) : []
  const shown = result ?? costResult
  const costText = costResult ? moneyRange(costResult.costRange.min, costResult.costRange.max, formatMoney) : ''

  const summary = costResult
    ? costOnlySummary(
        'Alternative Funding ROI',
        `${formatMoney(input.amount)} for ${input.termMonths} months${costInput.protects > 0 ? `, protects ${formatMoney(costInput.protects)}` : ''}`,
        costText,
      )
    : result
    ? buildSummary('Alternative Funding ROI', `${formatMoney(input.amount)} needed for ${input.termMonths} months, expects ${formatMoney(input.revenue)} revenue at ${parseNumber(margin)}% margin`, [
        `cost ${moneyRange(result.costRange.min, result.costRange.max, formatMoney)}`,
        `net gain ${moneyRange(Math.min(...gains), Math.max(...gains), signed)}`,
      ])
    : null

  return (
    <div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="space-y-4">
          <Group title="Your numbers">
            <div>
              <ExampleChips
                activeLabel={active?.label}
                examples={PAYOFF_SITUATIONS.map(s => ({ label: s.label, onSelect: () => load(s), group: SITUATION_GROUP[s.mode] }))}
              />
              {active && <p className="mt-2 text-xs text-gray-600">{active.description}</p>}
            </div>
            <NumberField id="pf-amount" label="Money you need" prefix="$" value={amount} onChange={on(setAmount)} />
            {costOnly ? (
              <NumberField
                id="pf-protects"
                label="What this protects"
                prefix="$"
                value={protects}
                onChange={on(setProtects)}
                hint="Optional. What it protects: payroll, a closing, a contract."
              />
            ) : (
              <>
                <NumberField
                  id="pf-revenue"
                  label="Revenue this money brings in"
                  prefix="$"
                  range="payoffRevenue"
                  value={revenue}
                  onChange={on(setRevenue)}
                />
                <NumberField
                  id="pf-margin"
                  label="Margin on that revenue"
                  suffix="%"
                  range="payoffMargin"
                  value={margin}
                  onChange={on(setMargin)}
                  hint="Revenue minus direct costs."
                />
              </>
            )}
          </Group>

          <Group title="The deal">
            <NumberField id="pf-term" label="Term in months" range="payoffTerm" value={termMonths} onChange={on(setTermMonths)} />
            <details className="rounded-md border border-gray-200 px-3 py-2" open={offerOpen} onToggle={e => setOfferOpen(e.currentTarget.open)}>
              <summary className="cursor-pointer text-sm font-semibold text-[#323b1e]">Offer you have (optional)</summary>
              <div className="mt-3 space-y-4 pb-1">
                <Segmented
                  name="pf-offer-pricing"
                  legend="Quoted as"
                  value={offerPricing}
                  options={[
                    { value: 'factor', label: 'Factor rate' },
                    { value: 'apr', label: 'APR' },
                  ]}
                  onChange={p => {
                    touch()
                    setOfferPricing(p)
                    setOfferRate('')
                  }}
                />
                <NumberField
                  id="pf-offer-rate"
                  label={offerPricing === 'factor' ? 'Factor rate' : 'Yearly rate (APR)'}
                  suffix={offerPricing === 'apr' ? '%' : undefined}
                  range={offerPricing === 'factor' ? 'factor' : 'loanApr'}
                  value={offerRate}
                  onChange={on(setOfferRate)}
                />
                <NumberField id="pf-offer-fee" label={FEE_FIELD.label} suffix="%" range="fee" hint={FEE_FIELD.caption} value={offerFee} onChange={on(setOfferFee)} />
                {offerProblem && <Notice>{offerProblem}</Notice>}
              </div>
            </details>
          </Group>
        </div>

        <div aria-live="polite" className="space-y-4">
          <div className="max-w-xs">
            <SelectField
              id="pf-scenario"
              label="What if it goes wrong?"
              value={scenario}
              options={costOnly ? COST_SCENARIOS : SCENARIOS}
              onChange={s => {
                touch()
                setScenario(s)
              }}
            />
          </div>
          {!shown ? (
            <Notice>{problem ?? 'These numbers cannot be priced. Check the term and the amount.'}</Notice>
          ) : costResult ? (
            <>
              <dl className="grid gap-3 sm:grid-cols-2">
                <Stat label="Cost of the money" value={costText} />
                <Stat label="Per dollar" value={formatCentsRange(costResult.perDollarRange.min, costResult.perDollarRange.max)} />
                <Stat label="Per month" value={moneyRange(costResult.perMonthRange.min, costResult.perMonthRange.max, formatMoney)} />
                {costResult.shareRange && (
                  <Stat
                    label="Cost as a share of what it protects"
                    value={pctRange(costResult.shareRange.min, costResult.shareRange.max)}
                  />
                )}
              </dl>

              <div className="overflow-hidden rounded-xl border border-gray-200">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Cost by funding structure</caption>
                  <thead className="bg-gray-50 text-xs text-gray-600">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-semibold">Structure</th>
                      <th scope="col" className="px-2 py-2 text-right font-semibold">Cost</th>
                      <th scope="col" className="hidden px-3 py-2 font-semibold sm:table-cell"><span className="sr-only">Comparison</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {costRows.map(r => (
                      <tr key={r.id}>
                        <th scope="row" className="px-3 py-2.5 font-semibold text-[#323b1e]">
                          {r.label}
                          <span className="block text-xs font-normal text-gray-600">{r.detail}</span>
                          <span className="mt-1.5 block sm:hidden">
                            <CostChip level={r.chip} />
                          </span>
                        </th>
                        <td className="px-2 py-2.5 text-right font-semibold tabular-nums text-[#323b1e]">{formatMoney(r.cost)}</td>
                        <td className="hidden px-3 py-2.5 sm:table-cell">
                          <CostChip level={r.chip} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="text-sm text-gray-800">{COST_ONLY_LINE}</p>
              {scenario === 'late-payment' && (
                <Notice>Factor-rate cost is set up front, so a late payout strains cash flow instead. The bank loan costs more.</Notice>
              )}
              <p className="text-xs text-gray-600">Financing cost only. Taxes and other costs are not counted.</p>
            </>
          ) : result && (
            <>
              <dl className="grid gap-3 sm:grid-cols-2">
                <Stat label="Expected profit" value={formatMoney(result.profit)} sub={ASSUMPTION_LINE} />
                <Stat label="Net gain after the cost of the money" value={moneyRange(Math.min(...gains), Math.max(...gains), signed)} />
              </dl>

              <div>
                <h3 className="mb-2 text-sm font-semibold text-[#323b1e]">
                  Cost of the money: {moneyRange(result.costRange.min, result.costRange.max, formatMoney)}
                </h3>
                <div className="overflow-hidden rounded-xl border border-gray-200">
                  <table className="w-full text-left text-sm">
                    <caption className="sr-only">Cost, net gain and verdict by funding structure</caption>
                    <thead className="bg-gray-50 text-xs text-gray-600">
                      <tr>
                        <th scope="col" className="px-3 py-2 font-semibold">Structure</th>
                        <th scope="col" className="px-2 py-2 text-right font-semibold">Cost</th>
                        <th scope="col" className="px-2 py-2 text-right font-semibold">Net gain</th>
                        <th scope="col" className="hidden px-3 py-2 font-semibold sm:table-cell"><span className="sr-only">Verdict</span></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {rows.map(r => (
                        <tr key={r.id}>
                          <th scope="row" className="px-3 py-2.5 font-semibold text-[#323b1e]">
                            {r.label}
                            <span className="block text-xs font-normal text-gray-600">{r.detail}</span>
                            <span className="mt-1.5 block sm:hidden">
                              <VerdictChip level={r.verdict.level} />
                            </span>
                          </th>
                          <td className="px-2 py-2.5 text-right tabular-nums text-gray-800">{formatMoney(r.cost)}</td>
                          <td className={`px-2 py-2.5 text-right font-semibold tabular-nums ${r.netGain < 0 ? 'text-red-800' : 'text-[#323b1e]'}`}>{signed(r.netGain)}</td>
                          <td className="hidden px-3 py-2.5 sm:table-cell">
                            <VerdictChip level={r.verdict.level} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <p className="text-sm text-gray-800">
                <span className="font-semibold text-[#323b1e]">Break-even margin:</span> {pctRange(result.breakEvenRange.min, result.breakEvenRange.max)}. Your plan assumes {parseNumber(margin)}%.
              </p>
              {scenario === 'late-payment' && (
                <Notice>Factor-rate cost is set up front, so a late payout strains cash flow instead. The bank loan costs more.</Notice>
              )}
              <p className="text-xs text-gray-600">Financing cost only. Taxes and other costs are not counted.</p>
            </>
          )}
        </div>
      </div>

      <div className="mt-6">{shown && <OfferInHand slug={SLUG} summary={summary} />}</div>
      <CalculatorCta slug={SLUG} amount={shown ? input.amount : null} summary={summary} />
    </div>
  )
}
