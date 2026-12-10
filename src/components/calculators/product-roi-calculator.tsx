'use client'

import { Fragment, useState } from 'react'
import { roiConfig } from '@/data/roi-calculators'
import type { CalculatorPrefill } from '@/lib/calculator-prefill'
import { formatCentsRange, formatMoney, formatPct } from '@/lib/finance-math'
import { ASSUMPTION_LINE, COST_ONLY_LINE, SITUATION_GROUP, roiSummary, runCostOnly, runRoi, type RoiSlug } from '@/lib/roi-models'
import { CalculatorCta, NumberField, Notice, OfferInHand, ResultPanel, SelectField, SituationField, useCalculatorUsage } from './calc-ui'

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
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-4">
          <SituationField
            id="roi-situation"
            value={situation ?? ''}
            options={config.situations.map(s => ({ value: s.id, label: s.label, group: bothKinds ? SITUATION_GROUP[s.mode] : undefined }))}
            onChange={load}
          />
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
          {config.fields.filter(f => f.group === 'deal').map(renderField)}
          {scenarios.length > 1 && (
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
          )}
        </div>

        <div aria-live="polite" className="space-y-4">
          {typeof result === 'string' ? (
            <Notice>{result}</Notice>
          ) : 'mode' in result ? (
            <>
              <ResultPanel
                label="Cost of the money"
                value={formatMoney(result.cost)}
                rows={[
                  { label: 'Per month', value: formatMoney(result.perMonth) },
                  { label: 'Per dollar', value: formatCentsRange(result.perDollar, result.perDollar) },
                  ...(result.share !== null ? [{ label: 'Share of what it protects', value: formatPct(result.share, 1) }] : []),
                  ...result.details,
                ]}
              />
              <p className="text-sm text-gray-800">{COST_ONLY_LINE}</p>
            </>
          ) : (
            <>
              <ResultPanel
                label={config.netLabel}
                value={signed(result.netGain)}
                negative={result.netGain < 0}
                rows={[
                  { label: config.profitLabel, value: formatMoney(result.profit) },
                  { label: 'Cost of the money', value: formatMoney(result.cost) },
                  ...(result.extra ? [{ label: result.extra.label, value: result.extra.value }] : []),
                  ...result.details,
                ]}
              />
              <p className="text-sm text-gray-700">{ASSUMPTION_LINE}</p>
              <p className="text-sm text-gray-800">{result.breakEven}</p>
            </>
          )}
        </div>
      </div>

      <CalculatorCta slug={slug} amount={summary && Number.isFinite(amount) ? amount : null} summary={summary} />
      {summary && <div className="mt-3"><OfferInHand slug={slug} summary={summary} /></div>}
    </div>
  )
}
