/**
 * Site-wide living pigment memory.
 *
 * Past rooms and tactile moments leave faint watercolor traces in a bounded
 * session ledger (and read any archived SENTINEL record from localStorage).
 * Recent imprints carry more weight than older ones, subtly tinting the
 * pointer's wet wash without ever erasing the page's own palette.
 */

export type WashTone = 'paper' | 'night'

export type PigmentKind = 'burn' | 'film' | 'sentinel' | 'alaya' | 'former'

export type FilmStockFamily = 'kodak' | 'fuji' | 'cinestill' | 'mono'

export type PigmentImprintInput =
  | PigmentKind
  | { kind: 'burn'; label?: string }
  | { kind: 'film'; stock?: string; roll?: string; label?: string }
  | { kind: 'sentinel'; label?: string }
  | { kind: 'alaya'; label?: string }
  | { kind: 'former'; era?: string; label?: string }

export type PigmentTrace = {
  /** Deduplication key (e.g. 'burn', 'film:kodak', 'sentinel'). */
  readonly id: string
  readonly kind: PigmentKind
  /** RGB channel triplet 'R, G, B' used on paper surfaces. */
  readonly paper: string
  /** RGB channel triplet 'R, G, B' used on dark/night surfaces. */
  readonly night: string
  /** Optional context such as film stock, roll id, or era slug. */
  readonly detail?: string
  /** Epoch timestamp (ms) when this imprint was last refreshed. */
  readonly at: number
}

export type WeightedPigmentTrace = PigmentTrace & {
  /** Recency decay weight in (0, 1], highest for the newest trace. */
  readonly weight: number
}

export type MemorySnapshot = {
  readonly traces: readonly WeightedPigmentTrace[]
  readonly count: number
  readonly hasSentinelArchive: boolean
}

export const PIGMENT_STORAGE_KEY = 'tdwhere:pigment-memory'
export const SENTINEL_STORAGE_KEY = 'tdwhere:sentinel'
export const MAX_PIGMENT_TRACES = 6
const RECENCY_DECAY = 0.72

export const BASE_WASHES: Record<WashTone, readonly string[]> = {
  paper: ['111, 129, 153', '200, 154, 79', '164, 98, 60', '111, 127, 79'],
  night: ['231, 201, 130', '159, 192, 205', '216, 179, 110'],
}

type PigmentSwatch = { readonly paper: string; readonly night: string }

const KIND_SWATCHES: Record<Exclude<PigmentKind, 'film'>, PigmentSwatch> = {
  burn: { paper: '218, 106, 44', night: '244, 152, 76' },
  sentinel: { paper: '224, 146, 66', night: '238, 172, 96' },
  alaya: { paper: '96, 134, 188', night: '132, 170, 222' },
  former: { paper: '166, 144, 108', night: '202, 180, 142' },
}

const FILM_SWATCHES: Record<FilmStockFamily, PigmentSwatch> = {
  kodak: { paper: '212, 162, 76', night: '232, 186, 104' },
  fuji: { paper: '78, 142, 116', night: '116, 184, 156' },
  cinestill: { paper: '196, 92, 74', night: '228, 126, 108' },
  mono: { paper: '126, 136, 148', night: '174, 184, 196' },
}

const FILM_STOCK_PATTERNS: readonly (readonly [RegExp, FilmStockFamily])[] = [
  [/cine|800t|400d|50d|vision/i, 'cinestill'],
  [/fuji|superia|velvia|provia|c200|pro\s*400h|xtra/i, 'fuji'],
  [/mono|ilford|hp-?5|fp-?4|delta|tri-?x|t-?max|double-?x|kentmere|\bpan\b|b\s*&\s*w|\bbw\b|黑白/i, 'mono'],
  [/kodak|gold|portra|ektar|ultra-?max|color-?plus|pro\s*image/i, 'kodak'],
]

const VALID_KINDS = new Set<string>(['burn', 'film', 'sentinel', 'alaya', 'former'])

export function classifyFilmStock(stock?: string): FilmStockFamily {
  if (!stock) return 'kodak'
  for (const [pattern, family] of FILM_STOCK_PATTERNS) {
    if (pattern.test(stock)) return family
  }
  return 'kodak'
}

function matchExplicitFilmStock(text?: string): FilmStockFamily | null {
  if (!text) return null
  for (const [pattern, family] of FILM_STOCK_PATTERNS) {
    if (pattern.test(text)) return family
  }
  return null
}

function readStorage(kind: 'session' | 'local', key: string): string | null {
  try {
    const store = kind === 'session' ? globalThis.sessionStorage : globalThis.localStorage
    if (!store) return null
    return store.getItem(key)
  } catch {
    return null
  }
}

function writeSessionStorage(key: string, value: string): void {
  try {
    globalThis.sessionStorage?.setItem(key, value)
  } catch {
    // Storage may be unavailable or full in private browsing / SSR.
  }
}

function removeSessionStorage(key: string): void {
  try {
    globalThis.sessionStorage?.removeItem(key)
  } catch {
    // Ignore storage removal errors.
  }
}

function hasSentinelArchiveInStorage(): boolean {
  const raw = readStorage('local', SENTINEL_STORAGE_KEY)
  if (!raw) return false
  const trimmed = raw.trim()
  if (!trimmed || trimmed === 'null' || trimmed === '{}' || trimmed === 'false') return false
  return true
}

function isValidTrace(value: unknown): value is PigmentTrace {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  return (
    typeof v.id === 'string' &&
    v.id.length > 0 &&
    typeof v.kind === 'string' &&
    VALID_KINDS.has(v.kind) &&
    typeof v.paper === 'string' &&
    typeof v.night === 'string' &&
    typeof v.at === 'number' &&
    Number.isFinite(v.at) &&
    (v.detail === undefined || typeof v.detail === 'string')
  )
}

function computeWeight(index: number): number {
  return Number((RECENCY_DECAY ** index).toFixed(3))
}

function buildSnapshot(list: readonly PigmentTrace[], hasSentinelArchive: boolean): MemorySnapshot {
  const traces: WeightedPigmentTrace[] = list.map((trace, index) => ({
    ...trace,
    weight: computeWeight(index),
  }))
  return {
    traces,
    count: traces.length,
    hasSentinelArchive,
  }
}

let hydrated = false
let traces: PigmentTrace[] = []
let hasSentinelArchive = false
let snapshot: MemorySnapshot = buildSnapshot([], false)
const listeners = new Set<() => void>()

function emit(): void {
  snapshot = buildSnapshot(traces, hasSentinelArchive)
  listeners.forEach((listener) => listener())
}

function persist(): void {
  writeSessionStorage(PIGMENT_STORAGE_KEY, JSON.stringify(traces))
}

function hydrate(): void {
  if (hydrated) return
  hydrated = true

  let loaded: PigmentTrace[] = []
  const raw = readStorage('session', PIGMENT_STORAGE_KEY)
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        const seen = new Set<string>()
        for (const item of parsed) {
          if (isValidTrace(item) && !seen.has(item.id)) {
            seen.add(item.id)
            loaded.push({
              id: item.id,
              kind: item.kind,
              paper: item.paper,
              night: item.night,
              ...(item.detail !== undefined ? { detail: item.detail } : {}),
              at: item.at,
            })
            if (loaded.length >= MAX_PIGMENT_TRACES) break
          }
        }
      }
    } catch {
      loaded = []
    }
  }

  hasSentinelArchive = hasSentinelArchiveInStorage()
  if (hasSentinelArchive && !loaded.some((t) => t.kind === 'sentinel')) {
    const sentinelTrace: PigmentTrace = {
      id: 'sentinel',
      kind: 'sentinel',
      paper: KIND_SWATCHES.sentinel.paper,
      night: KIND_SWATCHES.sentinel.night,
      detail: 'archive',
      at: 0,
    }
    if (loaded.length < MAX_PIGMENT_TRACES) {
      loaded = [...loaded, sentinelTrace]
    }
  }

  traces = loaded
  snapshot = buildSnapshot(traces, hasSentinelArchive)
}

function resolveTrace(input: PigmentImprintInput): PigmentTrace {
  const normalized = typeof input === 'string' ? { kind: input } : input
  const at = Date.now()

  if (normalized.kind === 'film') {
    const stock = 'stock' in normalized ? normalized.stock : undefined
    const roll = 'roll' in normalized ? normalized.roll : undefined
    const label = 'label' in normalized ? normalized.label : undefined
    const family = stock ? classifyFilmStock(stock) : (matchExplicitFilmStock(roll) ?? 'kodak')
    const swatch = FILM_SWATCHES[family]
    const detail = stock ?? label ?? roll
    return {
      id: `film:${family}`,
      kind: 'film',
      paper: swatch.paper,
      night: swatch.night,
      ...(detail ? { detail } : {}),
      at,
    }
  }

  const swatch = KIND_SWATCHES[normalized.kind]
  const era = normalized.kind === 'former' && 'era' in normalized ? normalized.era : undefined
  const label = 'label' in normalized ? normalized.label : undefined
  const detail = era ?? label

  return {
    id: normalized.kind,
    kind: normalized.kind,
    paper: swatch.paper,
    night: swatch.night,
    ...(detail ? { detail } : {}),
    at,
  }
}

/**
 * Records a new pigment imprint at the front of the bounded trace ledger,
 * refreshing its recency if an imprint with the same identity already exists.
 */
export function recordPigmentImprint(imprint: PigmentImprintInput): void {
  hydrate()
  const next = resolveTrace(imprint)
  const deduped = traces.filter((existing) => existing.id !== next.id)
  traces = [next, ...deduped].slice(0, MAX_PIGMENT_TRACES)
  if (next.kind === 'sentinel') {
    hasSentinelArchive = hasSentinelArchive || hasSentinelArchiveInStorage()
  }
  persist()
  emit()
}

function normalizePathname(pathname: string): string {
  const stripped = pathname.replace(/^\/tdwhere(?=\/|$)/, '') || '/'
  return stripped.length > 1 ? stripped.replace(/\/+$/, '') : stripped
}

/**
 * Maps a visited route (and optional query string) into a matching pigment imprint.
 */
export function recordRouteMemory(pathname: string, search = ''): void {
  const path = normalizePathname(pathname)

  if (path === '/alaya' || path.startsWith('/alaya/')) {
    recordPigmentImprint({ kind: 'alaya' })
    return
  }

  if (path === '/sentinel' || path.startsWith('/sentinel/')) {
    recordPigmentImprint({ kind: 'sentinel' })
    return
  }

  if (path === '/former' || path.startsWith('/former/')) {
    const era = path.startsWith('/former/') ? decodeURIComponent(path.slice('/former/'.length)) : undefined
    recordPigmentImprint({ kind: 'former', ...(era ? { era } : {}) })
    return
  }

  if (path === '/film' || path.startsWith('/film/')) {
    const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
    const queryRoll = params.get('roll') ?? undefined
    const queryStock = params.get('stock') ?? undefined
    const pathSegments = path.startsWith('/film/') ? path.slice('/film/'.length).split('/').filter(Boolean) : []
    const pathRoll = pathSegments[0] ? decodeURIComponent(pathSegments[0]) : undefined
    const roll = queryRoll ?? pathRoll
    if (roll || queryStock) {
      recordPigmentImprint({
        kind: 'film',
        ...(roll ? { roll } : {}),
        ...(queryStock ? { stock: queryStock } : {}),
      })
    }
  }
}

/**
 * Returns the active pointer wash palette for the given tone, blending the
 * site's base washes with the visitor's accumulated memory pigments weighted
 * by recency so remembered hues bleed naturally into subsequent strokes.
 */
export function getActiveWashPalette(tone: WashTone): string[] {
  hydrate()
  const base = [...BASE_WASHES[tone]]
  if (!snapshot.traces.length) return base

  const memorySwatches: string[] = []
  for (const trace of snapshot.traces) {
    const rgb = tone === 'night' ? trace.night : trace.paper
    const slots = trace.weight >= 0.8 ? 3 : trace.weight >= 0.5 ? 2 : 1
    for (let i = 0; i < slots; i++) {
      memorySwatches.push(rgb)
    }
  }

  return [...base, ...memorySwatches]
}

/**
 * Referentially stable snapshot suitable for React's `useSyncExternalStore`.
 */
export function getMemorySnapshot(): MemorySnapshot {
  hydrate()
  return snapshot
}

/**
 * Subscribes to changes in the pigment memory ledger (`useSyncExternalStore`-ready).
 */
export function subscribePigmentMemory(listener: () => void): () => void {
  hydrate()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * Clears in-memory traces and (by default) session storage. Intended for tests.
 */
export function resetPigmentMemory(options?: { clearStorage?: boolean }): void {
  const clearStorage = options?.clearStorage ?? true
  if (clearStorage) {
    removeSessionStorage(PIGMENT_STORAGE_KEY)
  }
  hydrated = false
  traces = []
  hasSentinelArchive = false
  snapshot = buildSnapshot([], false)
  listeners.forEach((listener) => listener())
}
