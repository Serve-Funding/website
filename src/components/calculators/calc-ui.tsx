'use client'

import { useCallback, useRef, useSyncExternalStore, type ReactNode } from 'react'
import Link from 'next/link'
import { ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui'
import { trackEvent } from '@/lib/tracking'
import { discoverHref, FREQUENCY_LABEL, parseNumber, type Frequency } from '@/lib/finance-math'
import { RANGES, rangeNote, type RangeKey, type RangeNote } from '@/data/calculator-ranges'
import { clearCalculatorContext, writeCalculatorContext } from '@/lib/calculator-context'

let shareNumbers = true
const shareListeners = new Set<() => void>()

function setShareNumbers(next: boolean) {
  shareNumbers = next
  shareListeners.forEach(l => l())
}

function useShareNumbers(): boolean {
  return useSyncExternalStore(
    listener => {
      shareListeners.add(listener)
      return () => shareListeners.delete(listener)
    },
    () => shareNumbers,
    () => true,
  )
}

/** On the way to /discover: keep the figures for the conversation when the visitor agreed, drop any earlier ones when not. */
function rememberNumbers(slug: string, summary: string | null | undefined) {
  try {
    if (shareNumbers && summary) writeCalculatorContext(window.sessionStorage, slug, summary, Date.now())
    else clearCalculatorContext(window.sessionStorage)
  } catch {
    // storage can be blocked; the visitor still reaches /discover
  }
}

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

export const FREQUENCY_OPTIONS: ReadonlyArray<{ value: Frequency; label: string }> = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
]

export function FrequencyField({ name, value, onChange }: { name: string; value: Frequency; onChange: (v: Frequency) => void }) {
  return <SelectField id={`${name}-select`} label="How often you repay" value={value} options={FREQUENCY_OPTIONS} onChange={onChange} />
}

interface ExampleChipsProps {
  examples: ReadonlyArray<{ label: string; onSelect: () => void; group?: string }>
  /** Small inline label before the chips, for example "Example:". */
  title?: string
  /** Label of the chip that is currently loaded, if any. */
  activeLabel?: string
}

/** Chips: each loads a whole realistic scenario. Examples that carry a `group` sit in one labelled row per group. */
export function ExampleChips({ examples, title, activeLabel }: ExampleChipsProps) {
  const groups = [...new Set(examples.map(e => e.group ?? ''))]
  return (
    <div className="space-y-2">
      {groups.map(group => (
        <div key={group} className="flex flex-wrap items-center gap-2">
          {(group || title) && <span className="text-xs font-semibold text-gray-600">{group || title}</span>}
          {examples
            .filter(e => (e.group ?? '') === group)
            .map(e => (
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
      ))}
    </div>
  )
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="rounded-xl bg-gray-50 px-4 py-3 text-sm text-gray-700">
      {children}
    </p>
  )
}

/** A short strip under the results for someone holding a real offer. No fees, no promises. */
export function OfferInHand({ slug, summary }: { slug: string; summary?: string | null }) {
  return (
    <div className="text-sm text-gray-700">
      <span className="font-semibold text-[#323b1e]">Offer in hand?</span> Send it over and we will tell you what we see.{' '}
      <Link
        href={discoverHref(slug, null)}
        onClick={() => {
          rememberNumbers(slug, summary)
          trackEvent('calculator_cta_click', { slug, placement: 'offer_in_hand' })
        }}
        className="font-semibold text-[#323b1e] underline underline-offset-2 hover:text-[#65773d]"
      >
        Send us the offer
      </Link>
    </div>
  )
}

/** The one call to action on a tool page: a quiet strip under the tool, like the big calculators do. The Discover link carries the amount bucket when there is one. */
export function CalculatorCta({
  slug,
  amount,
  summary,
  title = 'Want a second set of eyes?',
  text = 'A short conversation, no obligation.',
}: {
  slug: string
  amount: number | null
  /** One line of figures to carry into the conversation. Nothing is offered or stored without it. */
  summary?: string | null
  title?: string
  text?: string
}) {
  const share = useShareNumbers()
  return (
    <div className="mt-6 rounded-xl border border-gray-200 bg-white p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div>
          <p className="font-semibold text-[#323b1e]">{title}</p>
          <p className="text-sm text-gray-700">{text}</p>
        </div>
        <Link
          href={discoverHref(slug, amount)}
          onClick={() => {
            rememberNumbers(slug, summary)
            trackEvent('calculator_cta_click', { slug })
          }}
        >
          <Button variant="default">Talk it through</Button>
        </Link>
      </div>
      {summary && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-700">
          <span>We will share these numbers so you do not repeat them.</span>
          <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-[#323b1e]">
            <input
              type="checkbox"
              checked={share}
              onChange={e => setShareNumbers(e.target.checked)}
              className="h-4 w-4 accent-[#65773d]"
            />
            Share my numbers with Serve
          </label>
        </div>
      )}
    </div>
  )
}

/** The result, the way every big calculator shows it: one big number, then a few plain rows. */
export function ResultPanel({
  label,
  value,
  negative,
  rows,
  children,
}: {
  label: string
  value: ReactNode
  negative?: boolean
  rows: ReadonlyArray<{ label: string; value: ReactNode }>
  children?: ReactNode
}) {
  return (
    <div className="rounded-xl bg-[#f4f6ec] p-5 md:p-6">
      <p className="text-center text-sm font-semibold text-gray-700">{label}</p>
      <p className={`mt-1 text-center text-4xl font-bold md:text-5xl ${negative ? 'text-red-800' : 'text-[#323b1e]'}`}>{value}</p>
      <dl className="mt-5 divide-y divide-[#dfe5cf] border-t border-[#dfe5cf] text-sm">
        {rows.map(r => (
          <div key={r.label} className="flex items-baseline justify-between gap-4 py-2.5">
            <dt className="text-gray-700">{r.label}</dt>
            <dd className="text-right font-semibold tabular-nums text-[#323b1e]">{r.value}</dd>
          </div>
        ))}
      </dl>
      {children}
    </div>
  )
}

export { FREQUENCY_LABEL }
