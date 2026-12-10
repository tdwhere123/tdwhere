import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  BASE_WASHES,
  MAX_PIGMENT_TRACES,
  PIGMENT_STORAGE_KEY,
  SENTINEL_STORAGE_KEY,
  classifyFilmStock,
  getActiveWashPalette,
  getMemorySnapshot,
  recordPigmentImprint,
  recordRouteMemory,
  resetPigmentMemory,
  subscribePigmentMemory,
} from './pigmentMemory'

function createMemoryStorage(): Storage {
  const store = new Map<string, string>()
  return {
    get length() {
      return store.size
    },
    clear() {
      store.clear()
    },
    getItem(key: string) {
      return store.get(key) ?? null
    },
    key(index: number) {
      return [...store.keys()][index] ?? null
    },
    removeItem(key: string) {
      store.delete(key)
    },
    setItem(key: string, value: string) {
      store.set(key, value)
    },
  }
}

describe('pigmentMemory', () => {
  let sessionStore: Storage
  let localStore: Storage

  beforeEach(() => {
    sessionStore = createMemoryStorage()
    localStore = createMemoryStorage()
    vi.stubGlobal('sessionStorage', sessionStore)
    vi.stubGlobal('localStorage', localStore)
    resetPigmentMemory()
  })

  afterEach(() => {
    resetPigmentMemory()
    vi.unstubAllGlobals()
  })

  it('returns the untouched base washes when no memories exist', () => {
    expect(getActiveWashPalette('paper')).toEqual([...BASE_WASHES.paper])
    expect(getActiveWashPalette('night')).toEqual([...BASE_WASHES.night])
    expect(getMemorySnapshot().count).toBe(0)
  })

  it('maps burn, sentinel, alaya, former, and film stocks to their exact pigments', () => {
    recordPigmentImprint('burn')
    expect(getActiveWashPalette('paper')).toContain('218, 106, 44')
    expect(getActiveWashPalette('night')).toContain('244, 152, 76')

    resetPigmentMemory()
    recordPigmentImprint({ kind: 'sentinel' })
    expect(getActiveWashPalette('paper')).toContain('224, 146, 66')

    resetPigmentMemory()
    recordPigmentImprint({ kind: 'alaya' })
    expect(getActiveWashPalette('paper')).toContain('96, 134, 188')

    resetPigmentMemory()
    recordPigmentImprint({ kind: 'former', era: '2024' })
    expect(getActiveWashPalette('paper')).toContain('166, 144, 108')

    expect(classifyFilmStock('Kodak Gold 200')).toBe('kodak')
    expect(classifyFilmStock('Kodak Portra 400')).toBe('kodak')
    expect(classifyFilmStock('Fujifilm Superia X-TRA 400')).toBe('fuji')
    expect(classifyFilmStock('Fuji Velvia 50')).toBe('fuji')
    expect(classifyFilmStock('CineStill 800T')).toBe('cinestill')
    expect(classifyFilmStock('Ilford HP5 Plus')).toBe('mono')
    expect(classifyFilmStock('Monochrome B&W')).toBe('mono')

    resetPigmentMemory()
    recordPigmentImprint({ kind: 'film', stock: 'Kodak Portra 400' })
    expect(getActiveWashPalette('paper')).toContain('212, 162, 76')

    resetPigmentMemory()
    recordPigmentImprint({ kind: 'film', stock: 'Fuji Superia 400' })
    expect(getActiveWashPalette('paper')).toContain('78, 142, 116')

    resetPigmentMemory()
    recordPigmentImprint({ kind: 'film', stock: 'CineStill 800T' })
    expect(getActiveWashPalette('paper')).toContain('196, 92, 74')

    resetPigmentMemory()
    recordPigmentImprint({ kind: 'film', stock: 'Ilford HP5' })
    expect(getActiveWashPalette('paper')).toContain('126, 136, 148')
  })

  it('bounds the ledger to 6 distinct traces, deduplicates, and decays recency weights', () => {
    recordPigmentImprint({ kind: 'film', stock: 'Kodak Gold 200' })
    recordPigmentImprint({ kind: 'film', stock: 'Fuji Velvia 50' })
    recordPigmentImprint({ kind: 'film', stock: 'CineStill 800T' })
    recordPigmentImprint({ kind: 'film', stock: 'Ilford HP5' })
    recordPigmentImprint({ kind: 'former' })
    recordPigmentImprint({ kind: 'alaya' })
    recordPigmentImprint({ kind: 'sentinel' })
    recordPigmentImprint({ kind: 'burn' })

    const snap = getMemorySnapshot()
    expect(snap.count).toBe(MAX_PIGMENT_TRACES)
    expect(snap.traces.map((t) => t.id)).toEqual([
      'burn',
      'sentinel',
      'alaya',
      'former',
      'film:mono',
      'film:cinestill',
    ])

    // Weights strictly decay from newest to oldest
    for (let i = 1; i < snap.traces.length; i++) {
      expect(snap.traces[i].weight).toBeLessThan(snap.traces[i - 1].weight)
    }
    expect(snap.traces[0].weight).toBe(1)

    // Re-imprinting an older trace bumps it to the front without duplicating
    recordPigmentImprint({ kind: 'alaya' })
    const bumped = getMemorySnapshot()
    expect(bumped.count).toBe(MAX_PIGMENT_TRACES)
    expect(bumped.traces[0].id).toBe('alaya')
    expect(bumped.traces.filter((t) => t.id === 'alaya')).toHaveLength(1)

    // Active palette includes base washes and weights newest pigment more heavily than oldest
    const palette = getActiveWashPalette('paper')
    for (const base of BASE_WASHES.paper) {
      expect(palette).toContain(base)
    }
    const alayaCount = palette.filter((rgb) => rgb === '96, 134, 188').length
    const cinestillCount = palette.filter((rgb) => rgb === '196, 92, 74').length
    expect(alayaCount).toBeGreaterThan(cinestillCount)
  })

  it('maps routes automatically via recordRouteMemory', () => {
    recordRouteMemory('/')
    recordRouteMemory('/about')
    recordRouteMemory('/film')
    expect(getMemorySnapshot().count).toBe(0)

    recordRouteMemory('/alaya')
    recordRouteMemory('/sentinel')
    recordRouteMemory('/former/2023')
    recordRouteMemory('/film', '?roll=2025-10-fuji-superia')
    recordRouteMemory('/tdwhere/film/2025-09-ilford/03')

    const snap = getMemorySnapshot()
    expect(snap.traces.map((t) => t.id)).toEqual([
      'film:mono',
      'film:fuji',
      'former',
      'sentinel',
      'alaya',
    ])
    expect(snap.traces.find((t) => t.id === 'former')?.detail).toBe('2023')
  })

  it('persists to sessionStorage and seeds sentinel archive from localStorage', () => {
    localStore.setItem(SENTINEL_STORAGE_KEY, JSON.stringify({ title: ['定稿', 'Final'] }))
    resetPigmentMemory()

    const initial = getMemorySnapshot()
    expect(initial.hasSentinelArchive).toBe(true)
    expect(initial.traces.map((t) => t.id)).toEqual(['sentinel'])
    expect(getActiveWashPalette('paper')).toContain('224, 146, 66')

    recordPigmentImprint('burn')
    expect(sessionStore.getItem(PIGMENT_STORAGE_KEY)).toBeTruthy()

    // Rehydrate from sessionStorage without clearing it
    resetPigmentMemory({ clearStorage: false })
    const restored = getMemorySnapshot()
    expect(restored.traces.map((t) => t.id)).toEqual(['burn', 'sentinel'])
  })

  it('stays storage-safe when storage is absent, throws, or contains corrupt JSON', () => {
    sessionStore.setItem(PIGMENT_STORAGE_KEY, '{not valid json')
    resetPigmentMemory({ clearStorage: false })
    expect(getMemorySnapshot().count).toBe(0)

    const throwingStorage: Storage = {
      length: 0,
      clear() {
        throw new Error('denied')
      },
      getItem() {
        throw new Error('denied')
      },
      key() {
        throw new Error('denied')
      },
      removeItem() {
        throw new Error('denied')
      },
      setItem() {
        throw new Error('denied')
      },
    }
    vi.stubGlobal('sessionStorage', throwingStorage)
    vi.stubGlobal('localStorage', throwingStorage)
    resetPigmentMemory()
    expect(() => recordPigmentImprint('burn')).not.toThrow()
    expect(getMemorySnapshot().count).toBe(1)

    vi.stubGlobal('sessionStorage', undefined)
    vi.stubGlobal('localStorage', undefined)
    resetPigmentMemory()
    expect(() => recordRouteMemory('/alaya')).not.toThrow()
    expect(getMemorySnapshot().traces[0]?.id).toBe('alaya')
  })

  it('provides referentially stable snapshots and notifies subscribers', () => {
    const a = getMemorySnapshot()
    const b = getMemorySnapshot()
    expect(a).toBe(b)

    const listener = vi.fn()
    const unsub = subscribePigmentMemory(listener)

    recordPigmentImprint('burn')
    expect(listener).toHaveBeenCalledTimes(1)

    const c = getMemorySnapshot()
    expect(c).not.toBe(a)
    expect(getMemorySnapshot()).toBe(c)

    unsub()
    recordPigmentImprint('alaya')
    expect(listener).toHaveBeenCalledTimes(1)
  })
})
