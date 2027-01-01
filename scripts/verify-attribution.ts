/**
 * Guards first-touch attribution for the Discover form: what the browser records about how a visitor
 * arrived, and what it forwards to the portal. Runs in `npm run build`.
 */

import {
  ATTRIBUTION_KEY,
  ATTRIBUTION_TTL_MS,
  captureAttribution,
  ensureFirstTouch,
  readFirstTouch,
  resetMemoryTouch,
  toPayloadFields,
  type KeyValueStore,
} from '../src/lib/attribution'

let failures = 0
function check(name: string, ok: boolean, detail = '') {
  if (!ok) {
    failures++
    console.error(`FAIL  ${name}${detail ? ` -- ${detail}` : ''}`)
  }
}

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
  }
}
const throwing: KeyValueStore = {
  getItem: () => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('blocked')
  },
}

const base = 'https://www.servefunding.com'

const a = captureAttribution(
  `${base}/solutions/asset-based-lending?source=solution-asset-based-lending&utm_source=newsletter&utm_medium=email&utm_campaign=spring#pricing`,
  'https://www.google.com/search?q=secret+query',
)
check('path has no query or fragment', a.landing_path === '/solutions/asset-based-lending', a.landing_path)
check('source captured', a.landing_source === 'solution-asset-based-lending', a.landing_source)
check('referrer reduced to hostname', a.referrer_host === 'www.google.com', a.referrer_host)
check('utm captured', a.utm_source === 'newsletter' && a.utm_medium === 'email' && a.utm_campaign === 'spring')

check('src param used when source absent', captureAttribution(`${base}/x?src=hero`, '').landing_source === 'hero')
check('source wins over src', captureAttribution(`${base}/x?source=a&src=b`, '').landing_source === 'a')

for (const own of [
  'https://servefunding.com/discover',
  'https://www.servefunding.com/',
  'https://preview.servefunding.com/x',
  'http://localhost:3000/a',
  'https://deploy-abc.vercel.app/a',
]) {
  const href = own.includes('vercel.app') ? 'https://deploy-abc.vercel.app/b' : `${base}/b`
  check(`own host dropped: ${own}`, captureAttribution(href, own).referrer_host === '')
}
check('empty referrer', captureAttribution(`${base}/x`, '').referrer_host === '')
check('lookalike host kept', captureAttribution(`${base}/x`, 'https://notservefunding.com/').referrer_host === 'notservefunding.com')

const messy = captureAttribution(
  `${base}/x?utm_source=${encodeURIComponent('  <script>alert(1)</script>news  ')}&utm_medium=${'m'.repeat(500)}&utm_campaign=${encodeURIComponent('a\u0000b\nc')}`,
  '',
)
check('utm stripped of markup and trimmed', messy.utm_source === 'scriptalert1/scriptnews', messy.utm_source)
check('utm capped at 100', messy.utm_medium.length === 100, String(messy.utm_medium.length))
check('control characters removed', messy.utm_campaign === 'abc', JSON.stringify(messy.utm_campaign))

for (const garbage of [undefined, null, 42, {}, '', 'not a url', '://', 'javascript:alert(1)']) {
  let ok = true
  try {
    const out = captureAttribution(garbage, garbage)
    const strings = Object.values(out).every((v) => typeof v === 'string')
    ok = strings && !out.referrer_host && !out.utm_source
  } catch {
    ok = false
  }
  check(`garbage input is safe: ${String(garbage)}`, ok)
}
check('empty fields are omitted from payload', Object.keys(toPayloadFields(captureAttribution(`${base}/x`, ''))).join() === 'landing_path')

const t0 = 1_000_000_000_000
const local = memoryStore()
const stores = { local, session: null }
const first = ensureFirstTouch(stores, captureAttribution(`${base}/a?source=one`, 'https://news.example.com/'), t0)
const second = ensureFirstTouch(stores, captureAttribution(`${base}/b?source=two`, ''), t0 + 1000)
check('first touch not overwritten', first.landing_source === 'one' && second.landing_source === 'one' && second.landing_path === '/a')
const afterExpiry = ensureFirstTouch(stores, captureAttribution(`${base}/c?source=three`, ''), t0 + ATTRIBUTION_TTL_MS + 1)
check('expired first touch is replaced', afterExpiry.landing_source === 'three' && afterExpiry.landing_path === '/c')
check('stored under one key', local.data.has(ATTRIBUTION_KEY) && local.data.size === 1)

const sess = memoryStore()
ensureFirstTouch({ local: throwing, session: sess }, captureAttribution(`${base}/s?source=sess`, ''), t0)
check('session fallback when localStorage throws', readFirstTouch({ local: throwing, session: sess }, t0 + 5)?.landing_source === 'sess')

resetMemoryTouch()
ensureFirstTouch({ local: throwing, session: throwing }, captureAttribution(`${base}/m?source=mem`, ''), t0)
const mem = ensureFirstTouch({ local: throwing, session: throwing }, captureAttribution(`${base}/n?source=other`, ''), t0 + 5)
check('memory fallback keeps first touch when all storage throws', mem.landing_source === 'mem')

resetMemoryTouch()
const tampered = memoryStore()
tampered.setItem(ATTRIBUTION_KEY, '{"at":"x","a":5}')
check('tampered storage reads as none', readFirstTouch({ local: tampered, session: null }, t0) === null)
tampered.setItem(ATTRIBUTION_KEY, 'not json')
check('corrupt storage reads as none', readFirstTouch({ local: tampered, session: null }, t0) === null)

if (failures) {
  console.error(`\n${failures} attribution check(s) failed`)
  process.exit(1)
}
console.log('verify-attribution: all checks passed')
