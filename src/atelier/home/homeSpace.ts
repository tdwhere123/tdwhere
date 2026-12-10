import type { Rgb } from '../paint/presets'

export type StationId = 'alaya' | 'do-it' | 'sentinel'

export type StationSpec = {
  readonly id: StationId
  readonly index: number
  /** Paint bus channel for this project's 2D live oil canvas on Home. */
  readonly channel: string
  /** Scroll progress (0..1) inside `.a-dive` where this painting reaches peak focus. */
  readonly progress: number
  /** Depth window `[in0, in1, out0, out1]` for Z-space approach, focus plateau, and fly-past. */
  readonly window: readonly [number, number, number, number]
  /** Which side of the viewport holds the 2D oil study (`left` | `right`). */
  readonly artSide: 'left' | 'right'
  /** Subtle oil-glaze tint sent to the background Zhujiajian sea (`channel="home"`). */
  readonly seaGlaze: Rgb
  /** Warm pigment accent for chapter labels and active jumpers. */
  readonly accentHex: string
}

export type PointerVec = {
  readonly x: number
  readonly y: number
}

export type StationPose = {
  readonly weight: number
  /** Z-depth in px inside `perspective: 1200px` (negative = far ahead, positive = flying past lens). */
  readonly z: number
  readonly x: number
  readonly y: number
  readonly rotateX: number
  readonly rotateY: number
  readonly textZ: number
  readonly textX: number
  readonly textY: number
  readonly wipePct: number
}

/**
 * Three 2D oil-painted project chapters along the homepage Z-zoom corridor:
 * 0: Alaya — nocturnal Prussian-cobalt memory reflections (`pigment`)
 * 1: do-it — sunlit ochre furrows & upright guardrail posts (`construction`)
 * 2: SENTINEL — hand-brushed oil study of the vintage CRT review machine (`sentinel.webp`)
 */
export const STATIONS: readonly [StationSpec, StationSpec, StationSpec] = [
  {
    id: 'alaya',
    index: 0,
    channel: 'home-plate-0',
    progress: 0.2,
    window: [0.015, 0.14, 0.26, 0.42],
    artSide: 'right',
    seaGlaze: [0.88, 0.95, 1.1],
    accentHex: '#e4be73',
  },
  {
    id: 'do-it',
    index: 1,
    channel: 'home-plate-1',
    progress: 0.53,
    window: [0.31, 0.47, 0.59, 0.75],
    artSide: 'left',
    seaGlaze: [0.99, 0.96, 0.89],
    accentHex: '#dfd0a8',
  },
  {
    id: 'sentinel',
    index: 2,
    channel: 'home-plate-2',
    progress: 0.86,
    window: [0.64, 0.8, 0.94, 1.06],
    artSide: 'right',
    seaGlaze: [1.06, 0.91, 0.82],
    accentHex: '#e39658',
  },
] as const

/** Subtle oil-glaze multipliers when hovering entries in `.a-home-more`. */
export const MORE_GLAZES: readonly Rgb[] = [
  [1.06, 0.98, 0.88], // Film — Kodak Gold warmth
  [1.08, 0.92, 0.84], // Notes — toasted ember warmth
  [0.9, 0.96, 1.1],   // Former — archival cobalt
  [0.92, 1.02, 0.98], // About — coastal viridian
] as const

export const clamp01 = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : v)

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1
  const t = clamp01((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function mixGlaze(a: Rgb, b: Rgb, t: number): Rgb {
  const k = clamp01(t)
  return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]
}

/**
 * Smooth bell-shaped chapter focus weights `[w0, w1, w2]` across `.a-dive` scroll depth (0..1).
 * Adjacent windows overlap slightly in Z-space so the next distant oil study begins emerging ahead
 * while the current study flies past the camera lens.
 */
export function stationWeights(depth: number): [number, number, number] {
  const d = clamp01(depth)
  if (d <= 0.012) return [0, 0, 0]

  const weightAt = ([in0, in1, out0, out1]: readonly [number, number, number, number]) => {
    const rise = smoothstep(in0, in1, d)
    const fall = out1 > 1 ? 1 : 1 - smoothstep(out0, out1, d)
    return clamp01(rise * fall)
  }

  return [
    weightAt(STATIONS[0].window),
    weightAt(STATIONS[1].window),
    weightAt(STATIONS[2].window),
  ]
}

/**
 * Computes the 3D Z-corridor pose for a station's 2D oil study and accompanying typography:
 * - Approaching (`d < in1`): emerges from deep Z (`-560px -> -34px`), pulling closer (`拉近`).
 * - Focus plateau (`in1 <= d <= out0`): glides steadily past `z = 0px` for crisp viewing & wet-paint brushing.
 * - Fly-past (`d > out0`): surges forward past the lens (`+34px -> +430px`) and parts outward (`穿越`).
 * - Click-surge (`surge` `0..1`): pulls the clicked oil painting straight into the camera (`+450px`).
 */
export function computeStationPose(
  depth: number,
  stationIndex: number,
  opts: {
    pointer?: PointerVec
    narrow?: boolean
    surge?: number
  } = {},
): StationPose {
  const d = clamp01(depth)
  const idx = Math.max(0, Math.min(STATIONS.length - 1, stationIndex))
  const station = STATIONS[idx]
  const [in0, in1, out0, out1] = station.window
  const weights = stationWeights(d)
  const surge = clamp01(opts.surge ?? 0)
  const surgeEase = smoothstep(0, 1, surge)
  const weight = surge > 0 ? Math.max(weights[idx], 1 - surgeEase * 0.15) : weights[idx]
  const narrow = opts.narrow ?? false
  const px = Math.max(-1, Math.min(1, opts.pointer?.x ?? 0))
  const py = Math.max(-1, Math.min(1, opts.pointer?.y ?? 0))
  const sideSign = station.artSide === 'right' ? 1 : -1

  const zScale = narrow ? 0.42 : 1
  const farZ = -560 * zScale
  const nearInZ = -34 * zScale
  const nearOutZ = 34 * zScale
  const pastZ = 430 * zScale

  let z: number
  let x = 0
  let y = 0

  if (d <= in1) {
    const t = clamp01((d - in0) / Math.max(0.001, in1 - in0))
    const eased = 1 - Math.pow(1 - t, 2.15)
    z = lerp(farZ, nearInZ, eased)
    x = narrow ? 0 : sideSign * lerp(-44, 0, eased)
    y = lerp(42, 4, eased) * (narrow ? 0.55 : 1)
  } else if (d <= out0 || out1 > 1) {
    const spanEnd = out1 > 1 ? 1 : out0
    const t = clamp01((d - in1) / Math.max(0.001, spanEnd - in1))
    z = lerp(nearInZ, nearOutZ, t)
    x = 0
    y = lerp(4, -6, t) * (narrow ? 0.55 : 1)
  } else {
    const t = clamp01((d - out0) / Math.max(0.001, out1 - out0))
    const eased = Math.pow(t, 1.55)
    z = lerp(nearOutZ, pastZ, eased)
    x = narrow ? 0 : sideSign * lerp(0, 92, eased)
    y = lerp(-6, -34, eased) * (narrow ? 0.55 : 1)
  }

  // Click-to-dive surge: zooms directly into the oil canvas while centering it toward the lens
  if (surgeEase > 0) {
    z += surgeEase * (narrow ? 220 : 450)
    x += (narrow ? 0 : -sideSign * 78) * surgeEase
    y *= 1 - surgeEase
  }

  // Pointer-driven gallery parallax & subtle 3D canvas tilt
  const parallaxAmt = narrow ? 0 : clamp01(weight) * (1 - surgeEase * 0.7)
  x += -px * 15 * parallaxAmt
  y += -py * 11 * parallaxAmt
  const rotateY = (-px * 4.4 - sideSign * 1.4 * (1 - weight)) * parallaxAmt
  const rotateX = py * 3.1 * parallaxAmt

  const textZ = Math.max(-220 * zScale, Math.min(210 * zScale, z * 0.44)) - surgeEase * 120 * zScale
  const textX = (narrow ? 0 : -sideSign * (z > nearOutZ ? ((z - nearOutZ) / Math.max(1, pastZ - nearOutZ)) * 54 : 0)) + px * 7 * parallaxAmt
  const textY = y * 0.72 + py * 5 * parallaxAmt

  // Unfold the wet-brush reveal wipe early during Z-approach so the full approaching canvas is seen pulling in
  const approachReveal = clamp01((d - in0) / Math.max(0.001, (in1 - in0) * 0.82))
  const wipePct = surgeEase > 0 ? 122 : lerp(22, 122, smoothstep(0, 1, approachReveal))

  return {
    weight,
    z,
    x,
    y,
    rotateX,
    rotateY,
    textZ,
    textX,
    textY,
    wipePct,
  }
}

/** Returns the dominant station index (0 | 1 | 2) at a given dive progress, or null at the surface. */
export function activeStationIndex(depth: number): number | null {
  const weights = stationWeights(depth)
  let best = -1
  let bestWeight = 0.24
  for (let i = 0; i < weights.length; i++) {
    if (weights[i] > bestWeight) {
      bestWeight = weights[i]
      best = i
    }
  }
  return best >= 0 ? best : null
}

/**
 * Computes the 2D oil-glaze tint `[r, g, b]` applied to `HomeFrame`'s live Zhujiajian sea painting
 * (`paint('home', { type: 'glaze', color })`). Returns `[1, 1, 1]` at the hero surface so the
 * visitor's local-hour painting light stays pure.
 */
export function interpolateHomeGlaze(depth: number, moreHover: number | null = null): Rgb {
  const d = clamp01(depth)
  let glaze: Rgb = [1, 1, 1]
  glaze = mixGlaze(glaze, STATIONS[0].seaGlaze, smoothstep(0.02, 0.2, d))
  glaze = mixGlaze(glaze, STATIONS[1].seaGlaze, smoothstep(0.34, 0.53, d))
  glaze = mixGlaze(glaze, STATIONS[2].seaGlaze, smoothstep(0.66, 0.86, d))

  if (moreHover !== null && moreHover >= 0 && moreHover < MORE_GLAZES.length) {
    glaze = mixGlaze(glaze, MORE_GLAZES[moreHover], 0.65)
  }
  return glaze
}

export const SENTINEL_STORAGE_KEY = 'tdwhere:sentinel'

/**
 * Reads the archived record title saved by SENTINEL (`localStorage['tdwhere:sentinel']`),
 * returning `[zh, en]` when present and valid, or `null` otherwise.
 */
export function readSentinelArchive(
  storage?: Pick<Storage, 'getItem'> | null,
): readonly [string, string] | null {
  try {
    const store = storage === undefined ? globalThis.localStorage : storage
    if (!store) return null
    const raw = store.getItem(SENTINEL_STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (
      parsed &&
      typeof parsed === 'object' &&
      'title' in parsed &&
      Array.isArray((parsed as { title: unknown }).title)
    ) {
      const tuple = (parsed as { title: unknown[] }).title
      if (
        tuple.length >= 2 &&
        typeof tuple[0] === 'string' &&
        typeof tuple[1] === 'string' &&
        tuple[0].trim() &&
        tuple[1].trim()
      ) {
        return [tuple[0], tuple[1]]
      }
    }
    return null
  } catch {
    return null
  }
}
