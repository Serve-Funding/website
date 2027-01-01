export type Attribution = {
  landing_path: string
  landing_source: string
  referrer_host: string
  utm_source: string
  utm_medium: string
  utm_campaign: string
}

export type AttributionFields = Partial<Attribution>

export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>

export const ATTRIBUTION_KEY = 'serve_first_touch'
export const ATTRIBUTION_TTL_MS = 30 * 24 * 60 * 60 * 1000

const MAX_TAG_CHARS = 100
const MAX_PATH_CHARS = 200
const OWN_HOSTS = ['servefunding.com', 'localhost', '127.0.0.1']

const FIELD_KEYS: (keyof Attribution)[] = [
  'landing_path',
  'landing_source',
  'referrer_host',
  'utm_source',
  'utm_medium',
  'utm_campaign',
]

export const EMPTY_ATTRIBUTION: Attribution = {
  landing_path: '',
  landing_source: '',
  referrer_host: '',
  utm_source: '',
  utm_medium: '',
  utm_campaign: '',
}

export function sanitizeTag(value: unknown): string {
  if (typeof value !== 'string') return ''
  return value
    .replace(/[^A-Za-z0-9 _.\-+:/]/g, '')
    .trim()
    .slice(0, MAX_TAG_CHARS)
    .trim()
}

export function sanitizePath(value: unknown): string {
  if (typeof value !== 'string') return ''
  const pathOnly = value.split(/[?#]/)[0]
  const cleaned = pathOnly.replace(/[^A-Za-z0-9/_\-.~%]/g, '').slice(0, MAX_PATH_CHARS)
  return cleaned.startsWith('/') ? cleaned : ''
}

export function referrerHostOf(referrer: unknown, ownHost = ''): string {
  if (typeof referrer !== 'string' || !referrer) return ''
  let host = ''
  try {
    host = new URL(referrer).hostname.toLowerCase()
  } catch {
    return ''
  }
  if (!/^[a-z0-9.-]+$/.test(host)) return ''
  const own = [...OWN_HOSTS, ownHost.toLowerCase()].filter(Boolean)
  if (own.some((o) => host === o || host.endsWith(`.${o}`))) return ''
  return host.slice(0, MAX_TAG_CHARS)
}

export function captureAttribution(href: unknown, referrer: unknown): Attribution {
  let url: URL
  try {
    url = new URL(typeof href === 'string' ? href : '')
  } catch {
    return { ...EMPTY_ATTRIBUTION }
  }
  const params = url.searchParams
  return {
    landing_path: sanitizePath(url.pathname),
    landing_source: sanitizeTag(params.get('source') || params.get('src')),
    referrer_host: referrerHostOf(referrer, url.hostname),
    utm_source: sanitizeTag(params.get('utm_source')),
    utm_medium: sanitizeTag(params.get('utm_medium')),
    utm_campaign: sanitizeTag(params.get('utm_campaign')),
  }
}

export function toPayloadFields(attribution: Attribution): AttributionFields {
  const out: AttributionFields = {}
  for (const key of FIELD_KEYS) {
    if (attribution[key]) out[key] = attribution[key]
  }
  return out
}

function parseStored(raw: string | null, now: number): Attribution | null {
  if (!raw) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return null
    const record = parsed as Record<string, unknown>
    if (typeof record.at !== 'number' || now - record.at >= ATTRIBUTION_TTL_MS || record.at > now) return null
    const stored = record.a
    if (typeof stored !== 'object' || stored === null) return null
    const fields = stored as Record<string, unknown>
    return {
      landing_path: sanitizePath(fields.landing_path),
      landing_source: sanitizeTag(fields.landing_source),
      referrer_host: sanitizeTag(fields.referrer_host),
      utm_source: sanitizeTag(fields.utm_source),
      utm_medium: sanitizeTag(fields.utm_medium),
      utm_campaign: sanitizeTag(fields.utm_campaign),
    }
  } catch {
    return null
  }
}

function readFrom(store: KeyValueStore | null, now: number): Attribution | null {
  if (!store) return null
  try {
    return parseStored(store.getItem(ATTRIBUTION_KEY), now)
  } catch {
    return null
  }
}

function writeTo(store: KeyValueStore | null, value: string): boolean {
  if (!store) return false
  try {
    store.setItem(ATTRIBUTION_KEY, value)
    return true
  } catch {
    return false
  }
}

let memoryTouch: { at: number; a: Attribution } | null = null

export function resetMemoryTouch() {
  memoryTouch = null
}

export function readFirstTouch(
  stores: { local: KeyValueStore | null; session: KeyValueStore | null },
  now: number,
): Attribution | null {
  const fromStore = readFrom(stores.local, now) ?? readFrom(stores.session, now)
  if (fromStore) return fromStore
  if (memoryTouch && now - memoryTouch.at < ATTRIBUTION_TTL_MS) return memoryTouch.a
  return null
}

export function ensureFirstTouch(
  stores: { local: KeyValueStore | null; session: KeyValueStore | null },
  captured: Attribution,
  now: number,
): Attribution {
  const existing = readFirstTouch(stores, now)
  if (existing) return existing
  const serialized = JSON.stringify({ at: now, a: captured })
  if (!writeTo(stores.local, serialized) && !writeTo(stores.session, serialized)) {
    memoryTouch = { at: now, a: captured }
  }
  return captured
}

function browserStores(): { local: KeyValueStore | null; session: KeyValueStore | null } {
  let local: KeyValueStore | null = null
  let session: KeyValueStore | null = null
  try {
    local = window.localStorage
  } catch {}
  try {
    session = window.sessionStorage
  } catch {}
  return { local, session }
}

export function currentFirstTouchFields(): AttributionFields {
  if (typeof window === 'undefined') return {}
  try {
    const captured = captureAttribution(window.location.href, document.referrer)
    return toPayloadFields(ensureFirstTouch(browserStores(), captured, Date.now()))
  } catch {
    return {}
  }
}
