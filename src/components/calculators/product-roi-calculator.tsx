'use client'

import { Fragment, useState } from 'react'
import { roiConfig } from '@/data/roi-calculators'
import type { CalculatorPrefill } from '@/lib/calculator-prefill'
import { formatCentsRange, formatMoney, formatPct } from '@/lib/finance-math'
import { ASSUMPTION_LINE, COST_ONLY_LINE, SITUATION_GROUP, roiSummary, runCostOnly, runRoi, type RoiSlug } from '@/lib/roi-models'
import { CalculatorCta, ExampleChips, Group, NumberField, Notice, OfferInHand, SelectField, Stat, VerdictChip, useCalculatorUsage } from './calc-ui'

const signed = (n: number) => (n < 0 ? `-${formatMoney(-n)}` : formatMoney(n))

export function ProductRoiCalculator({ slug, prefill }: { slug: RoiSlug; prefill?: CalculatorPrefill }) {
  const config = roiConfig(slug)
  const touch = useCalculatorUsage(slug)
  const defaults = Object.fromEntries(config.fields.map(f => [f.id, f.default]))
  const fromUrl = prefill?.values.roi

  const [raw, setRaw] = useState<Record<string, string>>({ ...defaults, ...fromUrl })
  const startId = prefill?.values.situation ?? (fromUrl ? null : config.situations[0].id)
  const start = config.situations.find(s => s.id === startId)
  const [situation, setSituation] = useState<string | null>(startId)
  const [scenarioId, setScenarioId] = useState(config.scenarios[0].id)
  const [mode, setMode] = useState(start?.mode ?? 'return')
  const [protects, setProtects] = useState(prefill?.values.protects ?? start?.protects ?? '')

  const costOnly = mode === 'cost-only'
  const scenarios = costOnly ? config.costScenarios : config.scenarios
  const scenario = scenarios.find(s => s.id === scenarioId) ?? scenarios[0]
  const active = config.situations.find(s => s.id === situation)
  const bothKinds = new Set(config.situations.map(s => s.mode)).size > 1

  const setField = (id: string) => (value: string) => {
    touch()
    setRaw(prev => ({ ...prev, [id]: value }))
  }

  const load = (id: string) => {
    const s = config.situations.find(x => x.id === id)
    if (!s) return
    touch()
    setSituation(s.id)
    setMode(s.mode)
    setProtects(s.protects ?? '')
    setRaw({ ...defaults, ...s.values })
    setScenarioId(config.scenarios[0].id)
  }

  const result = costOnly ? runCostOnly(slug, config.fields, raw, protects, scenario) : runRoi(slug, config.fields, raw, scenario)
  const planned =
    scenario.id === scenarios[0].id ? result : costOnly ? runCostOnly(slug, config.fields, raw, protects) : runRoi(slug, config.fields, raw)
  const summary = typeof planned === 'string' ? null : roiSummary(config.summaryName, planned)
  const amount = Number(raw.amount?.replace(/[^0-9.]/g, ''))

  const renderField = (f: (typeof config.fields)[number]) =>
    f.kind === 'select' ? (
      <SelectField
        key={f.id}
        id={`roi-${f.id}`}
        label={f.label}
        value={raw[f.id] ?? f.default}
        options={f.options}
        onChange={v => setField(f.id)(v)}
      />
    ) : (
      <NumberField
        key={f.id}
        id={`roi-${f.id}`}
        label={f.label}
        prefix={f.prefix}
        suffix={f.suffix}
        range={f.range}
        hint={f.hint}
        value={raw[f.id] ?? ''}
        onChange={setField(f.id)}
      />
    )

  return (
    <div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="space-y-4">
          <Group title="Your numbers">
            <div>
              <ExampleChips
                title="Example:"
                activeLabel={active?.label}
                examples={config.situations.map(s => ({ label: s.label, onSelect: () => load(s.id), group: bothKinds ? SITUATION_GROUP[s.mode] : undefined }))}
              />
              {active && <p className="mt-2 text-xs text-gray-600">{active.description}</p>}
            </div>
            {config.fields.filter(f => f.group === 'numbers' && !(costOnly && f.kind === 'number' && f.returnOnly)).map(renderField)}
            {costOnly && (
              <NumberField
                id="roi-protects"
                label="What this protects"
                prefix="$"
                hint="Optional. What it protects: payroll, a closing, a contract."
                value={protects}
                onChange={value => {
                  touch()
                  setProtects(value)
                }}
              />
            )}
          </Group>
          <Group title="The deal">{config.fields.filter(f => f.group === 'deal').map(renderField)}</Group>
        </div>

        <div aria-live="polite" className="space-y-4">
          {scenarios.length > 1 && (
            <div className="max-w-xs">
              <SelectField
                id="roi-scenario"
                label="What if it goes wrong?"
                value={scenario.id}
                options={scenarios.map(s => ({ value: s.id, label: s.label }))}
                onChange={id => {
                  touch()
                  setScenarioId(id)
                }}
              />
            </div>
          )}
          {typeof result === 'string' ? (
            <Notice>{result}</Notice>
          ) : 'mode' in result ? (
            <>
              <dl className="grid gap-3 sm:grid-cols-2">
                <Stat label="Cost of the money" value={formatMoney(result.cost)} />
                <Stat label="Per dollar" value={formatCentsRange(result.perDollar, result.perDollar)} />
                <Stat label="Per month" value={formatMoney(result.perMonth)} />
                {result.share !== null && <Stat label="Cost as a share of what it protects" value={formatPct(result.share, 1)} />}
              </dl>
              <div className="rounded-xl border border-gray-200 p-4">
                <h3 className="text-sm font-semibold text-[#323b1e]">Breakdown</h3>
                <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm">
                  {result.details.map(d => (
                    <Fragment key={d.label}>
                      <dt className="text-gray-600">{d.label}</dt>
                      <dd className="text-right font-semibold tabular-nums text-[#323b1e]">{d.value}</dd>
                    </Fragment>
                  ))}
                </dl>
              </div>
              <p className="text-sm text-gray-800">{COST_ONLY_LINE}</p>
              <p className="text-xs text-gray-600">Financing cost only. Taxes and other costs are not counted.</p>
            </>
          ) : (
            <>
              <dl className="grid gap-3 sm:grid-cols-2">
                <Stat label={config.profitLabel} value={formatMoney(result.profit)} sub={ASSUMPTION_LINE} />
                <Stat
                  label={config.netLabel}
                  value={<span className={result.netGain < 0 ? 'text-red-800' : undefined}>{signed(result.netGain)}</span>}
                />
              </dl>
              {result.extra && (
                <dl>
                  <Stat label={result.extra.label} value={result.extra.value} sub={result.extra.sub} />
                </dl>
              )}
              <div className="rounded-xl border border-gray-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#323b1e]">Cost of the money: {formatMoney(result.cost)}</h3>
                  <VerdictChip level={result.verdict.level} />
                </div>
                <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm">
                  {result.details.map(d => (
                    <Fragment key={d.label}>
                      <dt className="text-gray-600">{d.label}</dt>
                      <dd className="text-right font-semibold tabular-nums text-[#323b1e]">{d.value}</dd>
                    </Fragment>
                  ))}
                </dl>
              </div>
              <p className="text-sm text-gray-800">{result.breakEven}</p>
              <p className="text-xs text-gray-600">Financing cost only. Taxes and other costs are not counted.</p>
            </>
          )}
        </div>
      </div>

      <div className="mt-6">{summary && <OfferInHand slug={slug} summary={summary} />}</div>
      <CalculatorCta slug={slug} amount={summary && Number.isFinite(amount) ? amount : null} summary={summary} />
    </div>
  )
}
