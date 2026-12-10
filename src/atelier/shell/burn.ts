/**
 * Shared burn bus, timing, and polar Fourier-anisotropic contour math used by
 * both the CSS keyhole `clip-path` and the WebGL2 3D curl shader (`BurnLayer.tsx`).
 */

export type Burn = { to: string; x?: number; y?: number; seed?: number }

/** Stage durations (ms): match-catch & smoulder, fractal lacy burn & 3D curl, cooling embers. */
export const IGNITE_MS = 620
export const EXPAND_MS = 1950
export const SETTLE_MS = 280

export const BURN_HARMONICS = 10
export const BURN_BUOYANCY = 0.095
export const BURN_STRETCH = 0.055
/**
 * Worst-case negative modulation across buoyancy (-0.095), horizontal stretch (-0.055),
 * and all 10 harmonics including k = 1 lopsided drift (-0.338) is -0.488 -> floor factor 0.512.
 * Worst-case radial drift penalty sum(|A_k * D_k|) = 0.23236 < 0.512, guaranteeing strictly
 * monotonic outward expansion at every angle and seed.
 * Scaling by 2.22 guarantees min_theta r(theta, 1) >= 1.1366 * reach > 1.05 * reach
 * (with enough margin that the inward 2D fractal char-lace band clears all 4 corners).
 */
export const BURN_CLEAR_SCALE = 2.22

export const BURN_FREQ = [1, 2, 3, 4, 5, 7, 9, 12, 16, 21] as const
export const BURN_AMP = [0.092, 0.068, 0.052, 0.038, 0.028, 0.02, 0.015, 0.011, 0.008, 0.006] as const
export const BURN_DRIFT = [0.35, -0.48, 0.62, -0.78, 0.92, -1.08, 1.24, -1.42, 1.62, -1.85] as const

const TWO_PI = Math.PI * 2

const listeners = new Set<(burn: Burn) => void>()

export function onBurn(listener: (burn: Burn) => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** False when nothing is listening (no layer, or no WebGL): the caller navigates as usual. */
export function burnTo(burn: Burn) {
  if (!listeners.size) return false
  listeners.forEach((fn) => fn(burn))
  return true
}

/** Set by the layer once it knows it can draw fire. */
export const burnable = { value: false }

/**
 * Organic non-linear expansion curve for Beat 2 (`0 -> 1`):
 * slow initial catch (`0..25%`), smooth perimeter-heat acceleration, and subtle
 * fiber-catch micro-surges while staying strictly monotonic (`f'(s) > 0.15` everywhere).
 */
export function burnExpandEase(t: number): number {
  const s = Math.max(0, Math.min(1, t))
  const base = s * 0.16 + s * s * 0.44 + s * s * s * 0.4
  const surge = 0.012 * s * (1 - s) * Math.sin(Math.PI * 5 * s)
  return Math.max(0, Math.min(1, base + surge))
}

/** Farthest viewport corner distance from `(ox, oy)` in top-down aspect-corrected coordinates. */
export function computeBurnReach(ox: number, oy: number, aspect: number): number {
  return Math.max(
    Math.hypot(0 - ox, 0 - oy),
    Math.hypot(aspect - ox, 0 - oy),
    Math.hypot(0 - ox, 1 - oy),
    Math.hypot(aspect - ox, 1 - oy),
  )
}

/** Seeded mulberry32 generator returning 10 harmonic phases in `[0, 2π)`. */
export function createBurnPhases(seed?: number): Float32Array {
  let state = (seed === undefined ? Math.floor(Math.random() * 0xffffffff) : Math.floor(seed)) >>> 0
  if (state === 0) state = 0x9e3779b9
  const phases = new Float32Array(BURN_HARMONICS)
  for (let i = 0; i < BURN_HARMONICS; i++) {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    const u = ((t ^ (t >>> 14)) >>> 0) / 4294967296
    phases[i] = u * TWO_PI
  }
  return phases
}

/**
 * Polar radius of the burn front at top-down angle `theta` (`atan2(dy, dx)` with `+y` downward).
 * Mirrors the GLSL `burnFront` function in `BurnLayer.tsx` identically:
 * - Thermal upward buoyancy (`-0.095 * sin(theta)`, faster toward `-y`)
 * - Laid-paper horizontal fiber stretch (`+0.055 * cos(2 * theta)`)
 * - 10 seeded drifting harmonic waves starting at `k = 1` for lopsided off-center drift
 */
export function burnFrontRadius(
  theta: number,
  expand: number,
  reach: number,
  phases: ArrayLike<number>,
): number {
  if (expand <= 0 || reach <= 0) return 0
  const e = Math.max(0, expand)
  let mod = -BURN_BUOYANCY * Math.sin(theta) + BURN_STRETCH * Math.cos(2 * theta)
  for (let k = 0; k < BURN_HARMONICS; k++) {
    const phase = phases[k] ?? 0
    mod += BURN_AMP[k] * Math.sin(BURN_FREQ[k] * theta + phase + BURN_DRIFT[k] * e)
  }
  return reach * BURN_CLEAR_SCALE * e * (1 + mod)
}

export const DEFAULT_CLIP_STEPS = 96

/**
 * Builds an `evenodd` CSS `clip-path: polygon(...)` keyhole that preserves the frozen
 * outgoing sheet outside the burn contour while cutting out the interior burn hole so the
 * live incoming article shines straight through.
 */
export function buildKeyholeClipPath(
  ox: number,
  oy: number,
  aspect: number,
  expand: number,
  reach: number,
  phases: ArrayLike<number>,
  steps = DEFAULT_CLIP_STEPS,
): string {
  if (expand <= 0 || reach <= 0 || aspect <= 0) return 'none'
  const count = Math.max(16, Math.round(steps))
  // Start the inner loop on the ray pointing toward the outer bridge anchor (-2%, -2%)
  // so the zero-area evenodd bridge never crosses the open hole.
  const theta0 = Math.atan2(-0.02 - oy, -0.02 * aspect - ox)
  const pts: string[] = ['-2% -2%', '102% -2%', '102% 102%', '-2% 102%', '-2% -2%']
  const invAspect = 100 / aspect
  for (let i = 0; i <= count; i++) {
    const theta = theta0 - (i / count) * TWO_PI
    const r = burnFrontRadius(theta, expand, reach, phases)
    const xPct = (ox + r * Math.cos(theta)) * invAspect
    const yPct = (oy + r * Math.sin(theta)) * 100
    pts.push(`${xPct.toFixed(3)}% ${yPct.toFixed(3)}%`)
  }
  return `polygon(evenodd, ${pts.join(', ')})`
}
