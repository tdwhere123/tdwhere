import { describe, expect, it, vi } from 'vitest'
import {
  BURN_BUOYANCY,
  BURN_FREQ,
  BURN_HARMONICS,
  BURN_STRETCH,
  DEFAULT_CLIP_STEPS,
  EXPAND_MS,
  IGNITE_MS,
  SETTLE_MS,
  buildKeyholeClipPath,
  burnExpandEase,
  burnFrontRadius,
  burnTo,
  burnable,
  computeBurnReach,
  createBurnPhases,
  onBurn,
} from './burn'

describe('burn phases and timing', () => {
  it('generates deterministic 10-harmonic phase vectors in [0, 2π)', () => {
    const a = createBurnPhases(12345)
    const b = createBurnPhases(12345)
    const c = createBurnPhases(67890)
    expect(a).toBeInstanceOf(Float32Array)
    expect(a).toHaveLength(BURN_HARMONICS)
    expect(Array.from(a)).toEqual(Array.from(b))
    expect(Array.from(a)).not.toEqual(Array.from(c))
    for (const phase of a) {
      expect(Number.isFinite(phase)).toBe(true)
      expect(phase).toBeGreaterThanOrEqual(0)
      expect(phase).toBeLessThan(Math.PI * 2)
    }
  })

  it('produces valid random phases when seed is omitted or zero', () => {
    const unseeded = createBurnPhases()
    const zeroSeed = createBurnPhases(0)
    expect(unseeded).toHaveLength(BURN_HARMONICS)
    expect(zeroSeed).toHaveLength(BURN_HARMONICS)
    for (let i = 0; i < BURN_HARMONICS; i++) {
      expect(unseeded[i]).toBeGreaterThanOrEqual(0)
      expect(unseeded[i]).toBeLessThan(Math.PI * 2)
      expect(zeroSeed[i]).toBeGreaterThanOrEqual(0)
      expect(zeroSeed[i]).toBeLessThan(Math.PI * 2)
    }
  })

  it('uses the three-beat breathing timings and monotonic organic expansion easing', () => {
    expect(IGNITE_MS).toBe(620)
    expect(EXPAND_MS).toBe(1950)
    expect(SETTLE_MS).toBe(280)
    expect(IGNITE_MS + EXPAND_MS).toBe(2570)
    expect(IGNITE_MS + EXPAND_MS + SETTLE_MS).toBe(2850)

    expect(burnExpandEase(-0.5)).toBe(0)
    expect(burnExpandEase(0)).toBe(0)
    // Slow initial catch across the first 25% of Beat 2 before accelerating smoothly.
    expect(burnExpandEase(0.25)).toBeGreaterThan(0.04)
    expect(burnExpandEase(0.25)).toBeLessThan(0.11)
    expect(burnExpandEase(0.5)).toBeGreaterThan(0.2)
    expect(burnExpandEase(0.5)).toBeLessThan(0.32)
    expect(burnExpandEase(1)).toBe(1)
    expect(burnExpandEase(2)).toBe(1)

    // Strictly monotonic everywhere on [0, 1] despite subtle fiber micro-surges.
    let prev = burnExpandEase(0)
    for (let i = 1; i <= 200; i++) {
      const next = burnExpandEase(i / 200)
      expect(next).toBeGreaterThan(prev)
      prev = next
    }
  })
})

describe('polar Fourier-anisotropic burn contour', () => {
  it('returns 0 when expand or reach is non-positive', () => {
    const phases = createBurnPhases(7)
    expect(burnFrontRadius(0, 0, 1.2, phases)).toBe(0)
    expect(burnFrontRadius(1.2, -0.2, 1.2, phases)).toBe(0)
    expect(burnFrontRadius(0.5, 0.5, 0, phases)).toBe(0)
  })

  it('is strictly 2π-periodic across the seam', () => {
    const phases = createBurnPhases(99)
    for (let i = 0; i < 64; i++) {
      const theta = -Math.PI + (i / 64) * Math.PI * 2
      const r0 = burnFrontRadius(theta, 0.65, 1.1, phases)
      const r1 = burnFrontRadius(theta + Math.PI * 2, 0.65, 1.1, phases)
      expect(r0).toBeCloseTo(r1, 10)
    }
  })

  it('includes k = 1 harmonic for genuine lopsided off-center asymmetry', () => {
    expect(Array.from(BURN_FREQ)).toEqual([1, 2, 3, 4, 5, 7, 9, 12, 16, 21])

    // Along theta = 0 vs theta = π, buoyancy (-sin) is 0 and horizontal stretch (cos 2θ) is identical,
    // so |r(0) - r(π)| / (r(0) + r(π)) measures pure odd-harmonic lopsidedness led by k = 1.
    let maxAsymmetry = 0
    for (let seed = 1; seed <= 30; seed++) {
      const phases = createBurnPhases(seed * 101)
      const rRight = burnFrontRadius(0, 0.55, 1.0, phases)
      const rLeft = burnFrontRadius(Math.PI, 0.55, 1.0, phases)
      const asym = Math.abs(rRight - rLeft) / (rRight + rLeft)
      if (asym > maxAsymmetry) maxAsymmetry = asym
    }
    expect(maxAsymmetry).toBeGreaterThan(0.08)
  })

  it('exhibits upward thermal buoyancy and horizontal paper-fiber stretch', () => {
    // Pairing phases with phases + π cancels all 10 harmonics identically, isolating exact anisotropy.
    const reach = 1.0
    const expand = 0.5
    const phases = createBurnPhases(42)
    const opposite = Float32Array.from(phases, (p) => (p + Math.PI) % (Math.PI * 2))
    const avgAt = (theta: number) =>
      0.5 * (burnFrontRadius(theta, expand, reach, phases) + burnFrontRadius(theta, expand, reach, opposite))

    const up = avgAt(-Math.PI / 2)
    const down = avgAt(Math.PI / 2)
    const horiz = 0.5 * (avgAt(0) + avgAt(Math.PI))
    const vert = 0.5 * (up + down)

    expect(up).toBeGreaterThan(down)
    const expectedBuoyancyRatio = (1 + BURN_BUOYANCY - BURN_STRETCH) / (1 - BURN_BUOYANCY - BURN_STRETCH)
    expect(up / down).toBeCloseTo(expectedBuoyancyRatio, 6)

    expect(horiz).toBeGreaterThan(vert)
    const expectedStretchRatio = (1 + BURN_STRETCH) / (1 - BURN_STRETCH)
    expect(horiz / vert).toBeCloseTo(expectedStretchRatio, 6)
  })

  it('expands strictly monotonically outward at every angle and seed', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const phases = createBurnPhases(seed * 37)
      for (let deg = 0; deg < 360; deg += 15) {
        const theta = (deg * Math.PI) / 180
        let prev = 0
        for (let step = 1; step <= 20; step++) {
          const r = burnFrontRadius(theta, step / 20, 1.15, phases)
          expect(r).toBeGreaterThan(prev)
          prev = r
        }
      }
    }
  })

  it('guarantees min_theta burnFrontRadius(theta, 1, reach, phases) > reach * 1.05 across 50 seeds and aspect ratios', () => {
    const aspects = [0.5, 0.75, 1.0, 16 / 9, 2.4]
    for (const aspect of aspects) {
      const ox = aspect * 0.5
      const oy = 0.48
      const reach = computeBurnReach(ox, oy, aspect)
      for (let seed = 1; seed <= 50; seed++) {
        const phases = createBurnPhases(seed * 7919)
        let minR = Infinity
        for (let i = 0; i < 360; i++) {
          const theta = (i / 360) * Math.PI * 2
          const r = burnFrontRadius(theta, 1, reach, phases)
          if (r < minR) minR = r
        }
        expect(minR).toBeGreaterThan(reach * 1.05)
        // Ensure the inward 2D fractal char-lace band (width <= 0.052) also clears all 4 corners.
        expect(minR - reach).toBeGreaterThan(0.052)
      }
    }
  })
})

describe('buildKeyholeClipPath', () => {
  it('returns "none" when expand, reach, or aspect is non-positive', () => {
    const phases = createBurnPhases(11)
    expect(buildKeyholeClipPath(0.8, 0.45, 1.6, 0, 1.0, phases)).toBe('none')
    expect(buildKeyholeClipPath(0.8, 0.45, 1.6, -0.1, 1.0, phases)).toBe('none')
    expect(buildKeyholeClipPath(0.8, 0.45, 1.6, 0.5, 0, phases)).toBe('none')
    expect(buildKeyholeClipPath(0.8, 0.45, 0, 0.5, 1.0, phases)).toBe('none')
  })

  it('builds a closed evenodd polygon keyhole with exact outer box prefix and 96 default steps', () => {
    const aspect = 16 / 9
    const ox = aspect * 0.5
    const oy = 0.47
    const reach = computeBurnReach(ox, oy, aspect)
    const phases = createBurnPhases(42)

    const clip = buildKeyholeClipPath(ox, oy, aspect, 0.4, reach, phases)
    expect(clip.startsWith('polygon(evenodd, -2% -2%, 102% -2%, 102% 102%, -2% 102%, -2% -2%, ')).toBe(true)
    expect(clip.endsWith(')')).toBe(true)

    const body = clip.slice('polygon(evenodd, '.length, -1)
    const vertices = body.split(', ')
    // 5 outer box vertices + 96 steps + 1 closing vertex = 102
    expect(DEFAULT_CLIP_STEPS).toBe(96)
    expect(vertices).toHaveLength(5 + DEFAULT_CLIP_STEPS + 1)

    // Inner loop closes cleanly back onto its starting vertex so the bridge retraces identically.
    expect(vertices[5]).toBe(vertices[vertices.length - 1])

    for (const pair of vertices) {
      const match = pair.match(/^(-?\d+(?:\.\d+)?)% (-?\d+(?:\.\d+)?)%$/)
      expect(match).not.toBeNull()
      expect(Number.isFinite(Number(match![1]))).toBe(true)
      expect(Number.isFinite(Number(match![2]))).toBe(true)
    }
  })

  it('clears all four viewport corners (> reach * 1.05) when expand reaches 1', () => {
    const aspect = 1.6
    const ox = aspect * 0.5
    const oy = 0.48
    const reach = computeBurnReach(ox, oy, aspect)
    const phases = createBurnPhases(2026)

    const clip = buildKeyholeClipPath(ox, oy, aspect, 1, reach, phases, DEFAULT_CLIP_STEPS)
    const vertices = clip.slice('polygon(evenodd, '.length, -1).split(', ').slice(5)
    for (const pair of vertices) {
      const [xs, ys] = pair.split(' ')
      const px = (parseFloat(xs) / 100) * aspect
      const py = parseFloat(ys) / 100
      const dist = Math.hypot(px - ox, py - oy)
      expect(dist).toBeGreaterThan(reach * 1.05)
    }
  })
})

describe('burn bus', () => {
  it('routes events to listeners and reports availability cleanly', () => {
    expect(burnable.value).toBe(false)
    expect(burnTo({ to: '/blog/next' })).toBe(false)

    const spy = vi.fn()
    const off = onBurn(spy)
    expect(burnTo({ to: '/blog/next', seed: 5 })).toBe(true)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith({ to: '/blog/next', seed: 5 })

    off()
    expect(burnTo({ to: '/blog/next' })).toBe(false)
  })
})
