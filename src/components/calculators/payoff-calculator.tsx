'use client'

import { useState } from 'react'
import { PAYOFF_DEFAULTS, PAYOFF_SITUATIONS, type PayoffSituation } from '@/lib/calculator-defaults'
import type { CalculatorPrefill } from '@/lib/calculator-prefill'
import {
  checkOffer,
  checkPayoff,
  evaluatePayoff,
  formatMoney,
  formatPct,
  parseNumber,
  type PayoffInput,
  type PayoffScenario,
  type StructureOutcome,
  type VerdictLevel,
  type YourOffer,
} from '@/lib/finance-math'
import {
  CalculatorCta,
  ExampleChips,
  NumberField,
  Notice,
  OfferInHand,
  ProfitCostBars,
  Segmented,
  SelectField,
  Stat,
  Summary,
  useCalculatorUsage,
} from './calc-ui'

const SLUG = 'will-the-money-pay-for-itself'

const SCENARIOS: ReadonlyArray<{ value: PayoffScenario; label: string }> = [
  { value: 'planned', label: 'As planned' },
  { value: 'lower-revenue', label: 'Revenue 20% lower' },
  { value: 'late-payment', label: 'Customer pays 30 days late (term +1 month)' },
]

const VERDICT_BORDER: Record<VerdictLevel, string> = {
  room: '#65773d',
  tight: '#bcb450',
  barely: '#bcb450',
  loses: '#b4402a',
}

const signed = (n: number) => (n < 0 ? `-${formatMoney(-n)}` : formatMoney(n))

function pctRange(min: number, max: number): string {
  const lo = formatPct(min, 1)
  const hi = formatPct(max, 1)
  return lo === hi ? lo : `${lo}–${hi}`
}

function StructureCard({ o, profit, scale }: { o: StructureOutcome; profit: number; scale: number }) {
  return (
    <section aria-label={o.label} className="rounded-xl border border-gray-200 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="text-base font-semibold text-[#323b1e]">{o.label}</h3>
        <span className="text-xs text-gray-600">{o.detail}</span>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
        <div>
          <dt className="text-xs text-gray-600">Cost of the money</dt>
          <dd className="font-bold text-[#323b1e]">{formatMoney(o.cost)}</dd>
        </div>
        <div>
          <dt className="text-xs text-gray-600">Net gain</dt>
          <dd className={`font-bold ${o.netGain < 0 ? 'text-red-800' : 'text-[#323b1e]'}`}>{signed(o.netGain)}</dd>
        </div>
        <div>
          <dt className="text-xs text-gray-600">Break-even margin</dt>
          <dd className="font-bold text-[#323b1e]">{formatPct(o.breakEvenMargin, 1)}</dd>
        </div>
      </dl>
      <div className="mt-3">
        <ProfitCostBars
          profit={profit}
          cost={o.cost}
          scale={scale}
          label={`${o.label}: expected profit ${formatMoney(profit)} against a cost of ${formatMoney(o.cost)}`}
        />
      </div>
      <p className="mt-3 border-l-4 py-0.5 pl-3 text-sm leading-relaxed text-gray-800" style={{ borderColor: VERDICT_BORDER[o.verdict.level] }}>
        {o.verdict.text}
      </p>
    </section>
  )
}

export function PayoffCalculator({ prefill }: { prefill?: CalculatorPrefill }) {
  const touch = useCalculatorUsage(SLUG)
  const v = prefill?.values ?? {}
  const startSituation = v.situation ?? (Object.keys(v).length === 0 ? 'big-order' : null)

  const [situation, setSituation] = useState<string | null>(startSituation)
  const [amount, setAmount] = useState(v.funding ?? PAYOFF_DEFAULTS.amount)
  const [termMonths, setTermMonths] = useState(v.termMonths ?? PAYOFF_DEFAULTS.termMonths)
  const [revenue, setRevenue] = useState(v.revenue ?? PAYOFF_DEFAULTS.revenue)
  const [margin, setMargin] = useState(v.margin ?? PAYOFF_DEFAULTS.margin)
  const [scenario, setScenario] = useState<PayoffScenario>('planned')
  const [offerPricing, setOfferPricing] = useState(PAYOFF_DEFAULTS.offerPricing)
  const [offerRate, setOfferRate] = useState(PAYOFF_DEFAULTS.offerRate)
  const [offerFee, setOfferFee] = useState(PAYOFF_DEFAULTS.offerFeePct)

  const on = (set: (v: string) => void) => (value: string) => {
    touch()
    set(value)
  }

  const load = (s: PayoffSituation) => {
    touch()
    setSituation(s.id)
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
  const problem = checkPayoff(input)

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

  const result = problem ? null : evaluatePayoff(input, scenario, offer)
  const rows = result ? [...result.structures, ...(result.offer ? [result.offer] : [])] : []
  const scale = result ? Math.max(result.profit, ...rows.map(r => r.cost)) : 0

  return (
    <div>
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-5">
          <ExampleChips
            title="What is the money for?"
            activeLabel={active?.label}
            examples={PAYOFF_SITUATIONS.map(s => ({ label: s.label, onSelect: () => load(s) }))}
          />
          {active && (
            <p className="rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-sm leading-relaxed text-gray-700">
              <span className="font-semibold text-[#323b1e]">Example:</span> {active.description} Change any number to match yours.
            </p>
          )}
          <NumberField id="pf-amount" label="Money you need" prefix="$" value={amount} onChange={on(setAmount)} />
          <NumberField
            id="pf-term"
            label="Term in months"
            range="payoffTerm"
            value={termMonths}
            onChange={on(setTermMonths)}
            hint="Until the money is paid back, or the opportunity has paid out."
          />
          <NumberField
            id="pf-revenue"
            label="Revenue this money unlocks"
            prefix="$"
            range="payoffRevenue"
            value={revenue}
            onChange={on(setRevenue)}
            hint="Over that term."
          />
          <NumberField
            id="pf-margin"
            label="Margin on that revenue"
            suffix="%"
            range="payoffMargin"
            value={margin}
            onChange={on(setMargin)}
            hint="Use your gross margin: revenue minus the direct cost of delivering it. If extra costs rise with this revenue, such as commissions, use contribution margin. Leave out overhead you pay either way."
          />
          <SelectField id="pf-scenario" label="What if it goes wrong?" value={scenario} options={SCENARIOS} onChange={s => {
              touch()
              setScenario(s)
            }} />
          <details className="rounded-md border border-gray-200 px-3 py-2" open={Boolean(offerRate)}>
            <summary className="cursor-pointer text-sm font-semibold text-[#323b1e]">Add the offer you have (optional)</summary>
            <div className="mt-3 space-y-4 pb-1">
              <Segmented
                name="pf-offer-pricing"
                legend="How it is quoted"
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
                hint="Exactly as the funder quoted it. Leave blank to skip."
              />
              <NumberField id="pf-offer-fee" label="Upfront fee (optional)" suffix="%" range="fee" value={offerFee} onChange={on(setOfferFee)} />
              {offerProblem && <Notice>{offerProblem}</Notice>}
            </div>
          </details>
        </div>

        <div aria-live="polite" className="space-y-4">
          {!result ? (
            <Notice>{problem ?? 'These numbers cannot be priced. Check the term and the amount.'}</Notice>
          ) : (
            <>
              <Summary>
                Money like this usually costs between {formatMoney(result.costRange.min)} and {formatMoney(result.costRange.max)} over these{' '}
                {result.input.termMonths} months. Your plan earns about {formatMoney(result.profit)} before financing.
                {scenario === 'lower-revenue' && ` That is with revenue 20% lower, ${formatMoney(result.input.revenue)} instead of ${formatMoney(input.revenue)}.`}
              </Summary>
              <dl>
                <Stat
                  strong
                  label="Break-even margin"
                  value={pctRange(result.breakEvenRange.min, result.breakEvenRange.max)}
                  sub={`You need at least this much margin on ${formatMoney(result.input.revenue)} of revenue for the money to pay for itself, depending on the structure. Your plan assumes ${parseNumber(margin)}%.`}
                />
              </dl>
              <div className="space-y-3">
                {rows.map(r => (
                  <StructureCard key={r.id} o={r} profit={result.profit} scale={scale} />
                ))}
              </div>
              {scenario === 'late-payment' && (
                <Notice>
                  A later payout does not change what a factor-rate structure costs, since that cost is set up front. The strain shows up in your cash flow instead. The bank-style loan does cost more, because interest runs for another month.
                </Notice>
              )}
              <p className="text-xs leading-relaxed text-gray-600">
                Cost of money here is financing cost only. It ignores taxes, other costs and what else you could do with the cash. The three structures are reference examples for learning, not offers or quotes.
              </p>
              <OfferInHand slug={SLUG} />
            </>
          )}
        </div>
      </div>

      <CalculatorCta
        slug={SLUG}
        amount={result ? input.amount : null}
        title="Want a second set of eyes on these numbers?"
        text="Tell us what you are weighing. A short conversation, no obligation."
      />
    </div>
  )
}
