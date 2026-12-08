'use client'

import { useCallback, useRef, type ReactNode } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui'
import { COLORS } from '@/lib/colors'
import { trackEvent } from '@/lib/tracking'
import { discoverHref, FREQUENCY_LABEL, type Frequency } from '@/lib/finance-math'

const FIELD_CLASS =
  'block w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base text-gray-900 placeholder-gray-400 focus:border-[#65773d] focus:outline-none focus:ring-2 focus:ring-[#65773d]/30'

/** Fires `calculator_used` once per page load, on the first input change. Carries the slug only. */
export function useCalculatorUsage(slug: string) {
  const fired = useRef(false)
  return useCallback(() => {
    if (fired.current) return
    fired.current = true
    trackEvent('calculator_used', { slug })
  }, [slug])
}

interface NumberFieldProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  prefix?: string
  suffix?: string
  hint?: string
  placeholder?: string
}

export function NumberField({ id, label, value, onChange, prefix, suffix, hint, placeholder }: NumberFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold text-[#323b1e]">
        {label}
      </label>
      <div className="relative">
        {prefix && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-gray-500">
            {prefix}
          </span>
        )}
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          placeholder={placeholder}
          aria-describedby={hintId}
          onChange={e => onChange(e.target.value)}
          className={`${FIELD_CLASS} ${prefix ? 'pl-7' : ''} ${suffix ? 'pr-9' : ''}`}
        />
        {suffix && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-500">
            {suffix}
          </span>
        )}
      </div>
      {hint && (
        <p id={hintId} className="mt-1 text-xs text-gray-600">
          {hint}
        </p>
      )}
    </div>
  )
}

interface SegmentedProps<T extends string> {
  name: string
  legend: string
  value: T
  options: ReadonlyArray<{ value: T; label: string }>
  onChange: (value: T) => void
}

/** Radio pills: real radio inputs, so arrow keys and screen readers work without extra code. */
export function Segmented<T extends string>({ name, legend, value, options, onChange }: SegmentedProps<T>) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-semibold text-[#323b1e]">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(o => (
          <label key={o.value} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="peer sr-only"
            />
            <span className="inline-block rounded-full border-2 border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition-colors peer-checked:border-[#65773d] peer-checked:bg-[#65773d] peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-[#65773d]/40 peer-focus-visible:ring-offset-2">
              {o.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export const FREQUENCY_OPTIONS: ReadonlyArray<{ value: Frequency; label: string }> = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
]

export function FrequencyField({ name, value, onChange }: { name: string; value: Frequency; onChange: (v: Frequency) => void }) {
  return <Segmented name={name} legend="How often you repay" value={value} options={FREQUENCY_OPTIONS} onChange={onChange} />
}

export function Stat({ label, value, sub, strong }: { label: string; value: ReactNode; sub?: ReactNode; strong?: boolean }) {
  return (
    <div className="rounded-xl bg-gray-50 px-4 py-3">
      <dt className="text-xs font-semibold uppercase tracking-wide text-gray-600">{label}</dt>
      <dd className={`mt-1 font-bold text-[#323b1e] ${strong ? 'text-3xl' : 'text-2xl'}`}>{value}</dd>
      {sub && <dd className="mt-0.5 text-sm text-gray-600">{sub}</dd>}
    </div>
  )
}

export function Summary({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl border-l-4 px-4 py-3 text-base leading-relaxed text-gray-800" style={{ borderColor: COLORS.tertiary, backgroundColor: COLORS.background }}>
      {children}
    </p>
  )
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="rounded-xl bg-gray-50 px-4 py-3 text-sm text-gray-700">
      {children}
    </p>
  )
}

/** One bar split into what you receive and what the money costs. */
export function CostBar({ received, cost, receivedLabel }: { received: number; cost: number; receivedLabel: string }) {
  const total = received + cost
  const costShare = total > 0 ? (cost / total) * 100 : 0
  return (
    <div>
      <div
        role="img"
        aria-label={`${receivedLabel} ${(100 - costShare).toFixed(0)} percent, cost of the money ${costShare.toFixed(0)} percent of everything repaid`}
        className="flex h-8 w-full overflow-hidden rounded-full"
        style={{ backgroundColor: COLORS.gray }}
      >
        <div style={{ width: `${100 - costShare}%`, backgroundColor: COLORS.primary }} />
        <div style={{ width: `${costShare}%`, backgroundColor: COLORS.tertiary }} />
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-gray-700">
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="inline-block h-3 w-3 rounded-sm" style={{ backgroundColor: COLORS.primary }} />
          {receivedLabel}
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="inline-block h-3 w-3 rounded-sm" style={{ backgroundColor: COLORS.tertiary }} />
          What the borrowing costs
        </li>
      </ul>
    </div>
  )
}

/** The one call to action on a tool page. The Discover link carries the amount bucket when there is one. */
export function CalculatorCta({ slug, amount }: { slug: string; amount: number | null }) {
  return (
    <div className="mt-8 rounded-2xl p-6 text-center" style={{ backgroundColor: COLORS.background }}>
      <p className="text-lg font-semibold text-[#323b1e]">Weighing an offer and want a second set of eyes?</p>
      <p className="mx-auto mt-1 max-w-xl text-gray-700">
        Tell us what you are looking at. A short conversation, no obligation.
      </p>
      <Link
        href={discoverHref(slug, amount)}
        onClick={() => trackEvent('calculator_cta_click', { slug })}
        className="mt-4 inline-block"
      >
        <Button variant="default" size="lg">
          Talk it through
        </Button>
      </Link>
    </div>
  )
}

export { FREQUENCY_LABEL }
