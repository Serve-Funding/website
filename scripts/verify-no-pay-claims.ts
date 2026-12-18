/**
 * HARD RULE: how Serve Funding is paid is NOT public. No page, FAQ, blog post, llms file or chatbot answer may state
 * or hint at the fee structure (success fee, commissions, retainers, "no upfront cost", "lenders pay us", percentages).
 * Runs in `npm run build`. Internal notes under docs/ are not published and are not scanned.
 *
 * Allowed: saying we explain how we work on the first call and agree it in writing. Generic talk about how OTHER
 * advisors behave is fine as long as it makes no claim about Serve's own pay.
 */

import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

const ROOTS = ['src', 'posts', 'public']
const SKIP_DIRS = new Set(['node_modules', '.next'])
// The Terms of Service carries a legal compensation disclosure. Removing it is a legal decision for Michael and Kyler,
// so it is the one named exception until they decide. The chatbot prompt states the rule itself (checked below).
const ALLOW = new Set(['src/app/terms-of-service/page.tsx', 'src/lib/ai.ts', 'src/data/last-updated.generated.ts'])

const FORBIDDEN: Array<[string, RegExp]> = [
  ['success fee', /success[- ]fee/i],
  ['retainer', /\bretainers?\b/i],
  ['"no diligence fee" claims', /\bno (due[- ])?diligence (fee|deposit)/i],
  ['"we are paid" wording', /\b(we|serve( funding)?) (are|is|only get|only gets|get|gets|earns?|receives?) (paid|a fee|commissions?|compensat)/i],
  ['"lenders pay us"', /lenders? pay(s)? (us|serve|our)/i],
  ['"our commission" or "our fee"', /\bour (commissions?|fees?)\b|commissions? from (the )?lenders?/i],
  ['"no upfront" claims', /no (upfront|up-front) (cost|costs|fee|fees)/i],
  ['"no hidden fees"', /no hidden fees/i],
  ['how Serve is paid', /how (we|serve( funding)?) (get|gets|are|is) paid|how we make money/i],
]

function walk(dir: string, out: string[]) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue
    const full = path.join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) walk(full, out)
    else if (/\.(tsx?|mdoc|md|txt|json)$/.test(name)) out.push(full)
  }
  return out
}

let failures = 0
for (const root of ROOTS) {
  for (const file of walk(root, [])) {
    const rel = file.split(path.sep).join('/')
    if (ALLOW.has(rel)) continue
    const lines = readFileSync(file, 'utf8').split('\n')
    lines.forEach((line, i) => {
      for (const [label, re] of FORBIDDEN) {
        if (re.test(line)) {
          failures++
          console.error(`FAIL ${rel}:${i + 1}: ${label}: ${line.trim().slice(0, 140)}`)
        }
      }
    })
  }
}

const ai = readFileSync('src/lib/ai.ts', 'utf8')
if (!/HOW SERVE IS PAID IS NOT PUBLIC/.test(ai) || /earns a success fee|NO upfront fee|NO retainer/i.test(ai)) {
  failures++
  console.error('FAIL src/lib/ai.ts: the chatbot prompt must say how Serve is paid is not public, and must not state a fee structure')
}

if (failures > 0) {
  console.error(`\n${failures} pay-claim problem(s). How Serve is paid must not appear on any public surface. See CLAUDE.md.`)
  process.exit(1)
}
console.log('verify-no-pay-claims: OK')
