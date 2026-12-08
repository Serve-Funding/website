/**
 * Guards the `/discover` suggested-answers contract with the Serve Quest game (a separate service that builds
 * these links). Two silent failure modes:
 *
 * 1. **A renamed option stops matching.** The game sends the form's option strings verbatim. If someone edits
 *    an answer in form-questions.ts, the suggestion quietly stops applying and nothing errors. This pins that the
 *    exact strings the game sends are still valid options.
 * 2. **The URL is trusted.** A suggestion must only ever be a form option: an unknown value, an unknown key or a
 *    contact field in the URL must be ignored, never carried into the form.
 *
 * Runs in `npm run build` alongside the other verifiers.
 */

import { formQuestions } from '../src/data/form-questions'
import { parseSuggestedAnswers } from '../src/lib/discover-prefill'

let failures = 0
function check(name: string, ok: boolean, detail = '') {
  if (!ok) {
    failures++
    console.error(`FAIL ${name}${detail ? `: ${detail}` : ''}`)
  }
}

const parse = (qs: string) => parseSuggestedAnswers(new URLSearchParams(qs), formQuestions)

// What the game sends today (see the game's discover.js).
const sent = parse(
  'funding_amount=%24100K-%24250K&annual_revenue=%241MM-%243MM&time_in_business=3-4+years' +
    '&financing_needs=Working+capital+to+support+growth&financing_needs=Equipment+or+asset+purchase' +
    '&credit_score_range=600-649&financing_type=Funding+based+on+monthly+revenue&utm_source=serve-quest',
)
check('single answers apply', sent.funding_amount === '$100K-$250K' && sent.annual_revenue === '$1MM-$3MM' && sent.time_in_business === '3-4 years', JSON.stringify(sent))
check('multi answers apply', Array.isArray(sent.financing_needs) && sent.financing_needs.length === 2, JSON.stringify(sent.financing_needs))
check('keys that are not form questions are ignored', !('credit_score_range' in sent) && !('financing_type' in sent) && !('utm_source' in sent))

const hostile = parse('funding_amount=%24999MM&annual_revenue=&financing_needs=nope&name=Eve&email=e%40x.com&phone=1&business_industry=Other')
check('unknown values are dropped', !('funding_amount' in hostile) && !('annual_revenue' in hostile) && !('financing_needs' in hostile), JSON.stringify(hostile))
check('contact details are never read', !('name' in hostile) && !('email' in hostile) && !('phone' in hostile))
check('a valid value still applies beside invalid ones', hostile.business_industry === 'Other')

const dupes = parse('financing_needs=Other&financing_needs=Other')
check('duplicates collapse', Array.isArray(dupes.financing_needs) && dupes.financing_needs.length === 1)

if (failures) {
  console.error(`\n${failures} discover-prefill check(s) failed`)
  process.exit(1)
}
console.log('discover-prefill: ok')
