import type { Question } from '@/data/form-questions'

export type SuggestedAnswers = Record<string, string | string[]>

/** Most options any multi-select offers is 7; a link carrying more than this is not one we built. */
const MAX_MULTI = 8

/**
 * Suggested starting answers for /discover, read from the query string (the Serve Quest game links here).
 *
 * A suggestion is only ever a pre-selected option: nothing is recorded, sent to a webhook or scored until the
 * visitor taps, so a hand-edited link cannot put an answer on a lead the visitor did not confirm. Every value must
 * equal one of the question's own options; anything else, and any key that is not a form question, is dropped.
 * Contact details are never read from the URL.
 */
export function parseSuggestedAnswers(
  params: { get(name: string): string | null; getAll(name: string): string[] },
  questions: readonly Question[],
): SuggestedAnswers {
  const out: SuggestedAnswers = {}
  for (const q of questions) {
    if (q.type === 'contact-info' || q.answers.length === 0) continue
    if (q.type === 'multi') {
      const picked = [...new Set(params.getAll(q.id))].filter(v => q.answers.includes(v)).slice(0, MAX_MULTI)
      if (picked.length) out[q.id] = picked
      continue
    }
    const value = params.get(q.id)
    if (value && q.answers.includes(value)) out[q.id] = value
  }
  return out
}
