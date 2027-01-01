/**
 * The calculator-to-conversation hand-off. When a visitor leaves a calculator for /discover with sharing on,
 * a small context object (which calculator, a one-line summary of the figures) waits in sessionStorage for 24 hours
 * and rides along on the portal lead. Figures only: nothing here ever holds a name, an email or a phone number.
 */

import { CALCULATOR_SLUGS } from '@/lib/calculator-slugs'

export const CONTEXT_KEY = 'serve_calculator_context'
export const CONTEXT_TTL_MS = 24 * 60 * 60 * 1000
export const SUMMARY_MAX = 300

export interface CalculatorContext {
  slug: string
  summary: string
  /** Epoch milliseconds when it was stored. */
  ts: number
}

export interface PortalCalculatorFields {
  calculator_slug?: string
  calculator_summary?: string
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g
const EMAIL_LIKE = /\S+@\S+/g

/** Strips control characters and anything email-shaped, collapses whitespace, caps at 300 characters. */
export function sanitizeSummary(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  return raw.replace(CONTROL_CHARS, ' ').replace(EMAIL_LIKE, '').replace(/\s+/g, ' ').trim().slice(0, SUMMARY_MAX).trim()
}

export function isCalculatorSlug(value: unknown): value is string {
  return typeof value === 'string' && (CALCULATOR_SLUGS as readonly string[]).includes(value)
}

/** A stored value, or null when it is malformed, from an unknown calculator, empty, from the future or older than 24 hours. */
export function sanitizeContext(raw: unknown, now: number): CalculatorContext | null {
  if (typeof raw !== 'object' || raw === null) return null
  const { slug, summary, ts } = raw as Record<string, unknown>
  if (!isCalculatorSlug(slug) || typeof ts !== 'number' || !Number.isFinite(ts)) return null
  if (ts > now + 60_000 || now - ts > CONTEXT_TTL_MS) return null
  const clean = sanitizeSummary(summary)
  if (!clean) return null
  return { slug, summary: clean, ts }
}

/** "<Name>: <facts>" joined and capped so the lead line never runs long. */
export function buildSummary(name: string, facts: string, results: readonly string[] = []): string {
  return sanitizeSummary([`${name}: ${facts}`, ...results].join('; '))
}

export function writeCalculatorContext(storage: StorageLike, slug: string, summary: string, now: number): boolean {
  const clean = sanitizeSummary(summary)
  if (!isCalculatorSlug(slug) || !clean) return false
  try {
    storage.setItem(CONTEXT_KEY, JSON.stringify({ slug, summary: clean, ts: now } satisfies CalculatorContext))
    return true
  } catch {
    return false
  }
}

export function clearCalculatorContext(storage: StorageLike): void {
  try {
    storage.removeItem(CONTEXT_KEY)
  } catch {
    // storage can be blocked; there is nothing to clear then
  }
}

export function readCalculatorContext(storage: StorageLike, now: number): CalculatorContext | null {
  try {
    const raw = storage.getItem(CONTEXT_KEY)
    if (!raw) return null
    return sanitizeContext(JSON.parse(raw), now)
  } catch {
    return null
  }
}

/** The two fields added to the portal lead, or none when there is no fresh context. */
export function portalCalculatorFields(storage: StorageLike | null, now: number): PortalCalculatorFields {
  if (!storage) return {}
  const ctx = readCalculatorContext(storage, now)
  return ctx ? { calculator_slug: ctx.slug, calculator_summary: ctx.summary } : {}
}
