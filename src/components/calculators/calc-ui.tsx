'use client'

import { useCallback, useRef, type ReactNode } from 'react'
import Link from 'next/link'
import { ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui'
import { COLORS } from '@/lib/colors'
import { trackEvent } from '@/lib/tracking'
import { discoverHref, formatMoney, FREQUENCY_LABEL, parseNumber, type Frequency } from '@/lib/finance-math'
import { EXAMPLES_DISCLAIMER, RANGES, rangeNote, type RangeKey, type RangeNote } from '@/data/calculator-ranges'

/** Fires `calculator_used` once per page load, on the first input change. Carries the slug only. */
export function useCalculatorUsage(slug: string) {
  const fired = useRef(false)
  return useCallback(() => {
    if (fired.current) return
    fired.current = true
    trackEvent('calculator_used', { slug })
  }, [slug])
}

const SHELL_CLASS =
  'flex min-h-[3rem] w-full overflow-hidden rounded-md border border-gray-300 bg-white transition-colors hover:border-gray-400 focus-within:border-[#65773d] focus-within:outline focus-within:outline-2 focus-within:outline-[#65773d]/40'
const ADORNMENT_CLASS =
  'flex min-w-[2.5rem] shrink-0 items-center justify-center self-stretch bg-gray-50 px-2 text-sm font-medium text-gray-500'
const INNER_CLASS = 'block w-full bg-transparent px-3 pb-2 pt-[1.65rem] text-base text-gray-900 outline-none md:text-sm'
const LABEL_BASE = 'pointer-events-none absolute left-3 z-10 max-w-[calc(100%_-_1.5rem)] truncate text-gray-500 transition-all duration-150'
const LABEL_FLOATED = 'top-1.5 translate-y-0 text-xs text-gray-600'
const LABEL_PEER =
  'top-1/2 -translate-y-1/2 text-base md:text-sm peer-focus:top-1.5 peer-focus:translate-y-0 peer-focus:text-xs peer-focus:text-gray-600 peer-[:not(:placeholder-shown)]:top-1.5 peer-[:not(:placeholder-shown)]:translate-y-0 peer-[:not(:placeholder-shown)]:text-xs peer-[:not(:placeholder-shown)]:text-gray-600'

interface ShellProps {
  label: string
  htmlFor: string
  floated?: boolean
  start?: string
  end?: string
  children: ReactNode
}

/** The portal's field look: a flat bordered box, small floated label at the top, adornment caps. */
function FieldShell({ label, htmlFor, floated, start, end, children }: ShellProps) {
  return (
    <div className={SHELL_CLASS}>
      {start && (
        <span aria-hidden="true" className={`${ADORNMENT_CLASS} border-r border-gray-300`}>
          {start}
        </span>
      )}
      <div className="relative min-w-0 flex-1">
        {children}
        <label htmlFor={htmlFor} className={`${LABEL_BASE} ${floated ? LABEL_FLOATED : LABEL_PEER}`}>
          {label}
        </label>
      </div>
      {end && (
        <span aria-hidden="true" className={`${ADORNMENT_CLASS} border-l border-gray-300`}>
          {end}
        </span>
      )}
    </div>
  )
}

/** A calm, non-blocking observation. Never an error: the result still calculates. */
export function RangeNoteText({ id, note }: { id: string; note: RangeNote | null }) {
  if (!note) return null
  return (
    <p id={id} role="status" className="mt-1.5 rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-xs leading-relaxed text-gray-700">
      {note.message}
      {note.href && (
        <>
          {' '}
          <Link href={note.href} className="font-semibold text-[#323b1e] underline underline-offset-2">
            {note.linkText}
          </Link>
        </>
      )}
    </p>
  )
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
  /** Typical band: adds the muted caption and, when the value is unusual, a calm note. */
  range?: RangeKey
}

export function NumberField({ id, label, value, onChange, prefix, suffix, hint, placeholder, range }: NumberFieldProps) {
  const caption = range ? RANGES[range].caption : undefined
  const note = range ? rangeNote(range, parseNumber(value)) : null
  const hintId = caption || hint ? `${id}-hint` : undefined
  const noteId = note ? `${id}-note` : undefined
  return (
    <div>
      <FieldShell label={label} htmlFor={id} start={prefix} end={suffix}>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          placeholder={placeholder || ' '}
          aria-describedby={[hintId, noteId].filter(Boolean).join(' ') || undefined}
          onChange={e => onChange(e.target.value)}
          className={`${INNER_CLASS} peer placeholder:text-transparent focus:placeholder:text-gray-400`}
        />
      </FieldShell>
      {hintId && (
        <p id={hintId} className="mt-1 text-xs text-gray-600">
          {caption && <span className={hint ? 'block' : undefined}>{caption}</span>}
          {hint}
        </p>
      )}
      <RangeNoteText id={noteId ?? `${id}-note`} note={note} />
    </div>
  )
}

interface SelectFieldProps<T extends string> {
  id: string
  label: string
  value: T
  options: ReadonlyArray<{ value: T; label: string }>
  onChange: (value: T) => void
}

/** Native select in the same shell. The label is always floated: a select is never empty. */
export function SelectField<T extends string>({ id, label, value, options, onChange }: SelectFieldProps<T>) {
  return (
    <FieldShell label={label} htmlFor={id} floated>
      <select
        id={id}
        value={value}
        onChange={e => onChange(e.target.value as T)}
        className={`${INNER_CLASS} cursor-pointer appearance-none pr-9`}
      >
        {options.map(o => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 mt-1 h-4 w-4 -translate-y-1/2 text-gray-500" />
    </FieldShell>
  )
}

interface SegmentedProps<T extends string> {
  name: string
  legend: string
  value: T
  options: ReadonlyArray<{ value: T; label: string }>
  onChange: (value: T) => void
}

/** Small joined radio control: real radio inputs, so arrow keys and screen readers work without extra code. */
export function Segmented<T extends string>({ name, legend, value, options, onChange }: SegmentedProps<T>) {
  return (
    <fieldset>
      <legend className="mb-1 text-xs font-semibold text-gray-600">{legend}</legend>
      <div className="inline-flex overflow-hidden rounded-md border border-gray-300 bg-white">
        {options.map(o => (
          <label key={o.value} className="cursor-pointer border-r border-gray-300 last:border-r-0">
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="peer sr-only"
            />
            <span
              className={`block px-4 py-2 text-sm font-semibold transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:-outline-offset-2 peer-focus-visible:outline-[#323b1e] ${
                value === o.value
                  ? 'bg-[#65773d] text-white hover:bg-[#65773d] hover:text-white'
                  : 'bg-white text-gray-700 hover:bg-[#eef1e3] hover:text-[#323b1e]'
              }`}
            >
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
  return <SelectField id={`${name}-select`} label="How often you repay" value={value} options={FREQUENCY_OPTIONS} onChange={onChange} />
}

interface ExampleChipsProps {
  examples: ReadonlyArray<{ label: string; onSelect: () => void }>
  title?: string
  /** Label of the chip that is currently loaded, if any. */
  activeLabel?: string
}

/** "Start from an example" chips: each loads a whole realistic scenario. */
export function ExampleChips({ examples, title = 'Start from an example', activeLabel }: ExampleChipsProps) {
  return (
    <div>
      <p className="mb-2 text-xs font-semibold text-gray-600">{title}</p>
      <div className="flex flex-wrap gap-2">
        {examples.map(e => (
          <button
            key={e.label}
            type="button"
            onClick={e.onSelect}
            aria-pressed={activeLabel === undefined ? undefined : activeLabel === e.label}
            className={`rounded-md border px-3 py-1.5 text-sm font-medium text-[#323b1e] transition-colors hover:border-[#65773d] hover:bg-[#eef1e3] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65773d] ${
              activeLabel === e.label ? 'border-[#65773d] bg-[#eef1e3]' : 'border-gray-300 bg-white'
            }`}
          >
            {e.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-gray-600">{EXAMPLES_DISCLAIMER}</p>
    </div>
  )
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

/** A short, honest strip under the results for someone holding a real offer. No fees, no promises. */
export function OfferInHand({ slug }: { slug: string }) {
  return (
    <div className="rounded-xl border border-gray-200 px-4 py-3 text-sm text-gray-700">
      <span className="font-semibold text-[#323b1e]">Offer in hand?</span> Numbers look off, or too good? Send us the offer and we will tell you what we see.{' '}
      <Link
        href={discoverHref(slug, null)}
        onClick={() => trackEvent('calculator_cta_click', { slug, placement: 'offer_in_hand' })}
        className="font-semibold text-[#323b1e] underline underline-offset-2 hover:text-[#65773d]"
      >
        Send us the offer
      </Link>
    </div>
  )
}

/** Profit and cost as two flat bars on one shared scale, so the comparison reads at a glance. */
export function ProfitCostBars({ profit, cost, scale, label }: { profit: number; cost: number; scale: number; label: string }) {
  const width = (v: number) => `${scale > 0 ? Math.max(0, Math.min(100, (v / scale) * 100)) : 0}%`
  return (
    <div role="img" aria-label={label} className="space-y-1.5">
      {[
        { name: 'Expected profit', value: profit, color: COLORS.primary },
        { name: 'Cost of the money', value: cost, color: COLORS.tertiary },
      ].map(b => (
        <div key={b.name} className="flex items-center gap-3 text-xs text-gray-700">
          <span className="w-28 shrink-0">{b.name}</span>
          <div className="h-3 flex-1 rounded-sm" style={{ backgroundColor: COLORS.gray }}>
            <div className="h-3 rounded-sm" style={{ width: width(b.value), backgroundColor: b.color }} />
          </div>
          <span className="w-20 shrink-0 text-right font-semibold tabular-nums text-gray-800">{formatMoney(b.value)}</span>
        </div>
      ))}
    </div>
  )
}

/** The one call to action on a tool page. The Discover link carries the amount bucket when there is one. */
export function CalculatorCta({
  slug,
  amount,
  title = 'Weighing an offer and want a second set of eyes?',
  text = 'Tell us what you are looking at. A short conversation, no obligation.',
}: {
  slug: string
  amount: number | null
  title?: string
  text?: string
}) {
  return (
    <div className="mt-8 rounded-2xl p-6 text-center" style={{ backgroundColor: COLORS.background }}>
      <p className="text-lg font-semibold text-[#323b1e]">{title}</p>
      <p className="mx-auto mt-1 max-w-xl text-gray-700">{text}</p>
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
